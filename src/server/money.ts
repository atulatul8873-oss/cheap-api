"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { newId, runBatch } from "@/lib/atomic";
import { appOrigin, requireUser } from "@/lib/guard";
import { applyPaymentStatus } from "@/lib/payments/apply";
import { getPaymentDriver, paymentsAreMocked } from "@/lib/payments";
import { topupQuote } from '@/lib/payments/referral-discount';
import { findPayCurrency } from "@/lib/payments/coins";
import { PaymentConfigError } from "@/lib/payments/types";
import { usdToMicros } from "@/lib/money";
import { formatUsd } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import type { ActionResult } from "@/server/auth";

export async function createTopupAction(
  amountRaw: string,
  payCurrency?: string,
): Promise<ActionResult<{ payUrl: string | null; paymentId: string; mock: boolean; address: string | null; memo: string | null; cryptoAmount: string | null; network: string | null }>> {
  const user = await requireUser();
  const settings = await getSettings();
  const amount = Number(amountRaw);
  if (!Number.isFinite(amount) || amount < settings.minTopupUsd) {
    return { ok: false, error: `Enter at least $${settings.minTopupUsd.toFixed(0)}.` };
  }
  if (amount > 1_000) return { ok: false, error: "The maximum top-up is $1,000." };
  const selected = payCurrency ? findPayCurrency(payCurrency) : null;
  if (payCurrency && !selected) return { ok: false, error: "Choose a supported coin and network." };
  const quote = topupQuote(amount,Boolean(user.referredById));
  const credits = usdToMicros(quote.creditUsd);
  const orderId = `ord_${randomBytes(8).toString("hex")}`;
  const origin = await appOrigin();
  try {
    const driver = getPaymentDriver();
    const invoice = await driver.createInvoice({
      amountUsd: quote.payUsd,
      orderId,
      description: `${settings.siteName} balance top-up`,
      ipnUrl: `${origin}/api/webhooks/nowpayments`,
      successUrl: `${origin}/topup?payment=return`,
      cancelUrl: `${origin}/topup?payment=cancel`,
      payCurrency: selected?.code,
    });
    const payment = await prisma.payment.create({
      data: {
        userId: user.id,
        provider: driver.name,
        externalId: invoice.externalId,
        orderId,
        amountUsd: quote.payUsd,
        credits,
        status: "pending",
        payUrl: invoice.payUrl,
        rawStatus: "waiting",
        address: invoice.address ?? null,
        memo: invoice.memo ?? null,
        coin: selected?.code ?? invoice.coin ?? null,
        network: selected?.network ?? invoice.network ?? null,
        cryptoAmount: invoice.cryptoAmount ?? null,
      },
    });
    revalidatePath("/topup");
    return {
      ok: true,
      payUrl: invoice.payUrl,
      paymentId: payment.id,
      mock: paymentsAreMocked(),
      address: invoice.address ?? null,
      memo: invoice.memo ?? null,
      cryptoAmount: invoice.cryptoAmount ?? null,
      network: invoice.network ?? null,
    };
  } catch (error) {
    return { ok: false, error: error instanceof PaymentConfigError ? error.message : "Could not start the payment. Please try again." };
  }
}

export async function simulatePaymentAction(paymentId: string): Promise<ActionResult> {
  if (!paymentsAreMocked()) return { ok: false, error: "Simulated payments are disabled." };
  const user = await requireUser();
  const payment = await prisma.payment.findFirst({ where: { id: paymentId, userId: user.id } });
  if (!payment) return { ok: false, error: "Payment not found." };
  const result = await applyPaymentStatus({ orderId: payment.orderId, paymentStatus: "finished", externalId: payment.externalId });
  if (result.outcome !== "credited" && result.outcome !== "duplicate") return { ok: false, error: "The test payment could not be applied." };
  revalidatePath("/topup");
  revalidatePath("/overview");
  revalidatePath("/referrals");
  return { ok: true };
}

export async function redeemPromoAction(codeRaw: string): Promise<ActionResult<{ message: string }>> {
  const user = await requireUser();
  const code = codeRaw.trim().toUpperCase();
  if (!code || code.length > 40) return { ok: false, error: "Enter a code." };
  const promo = await prisma.promoCode.findUnique({ where: { code } });
  if (!promo || !promo.active) return { ok: false, error: "That code is not active." };
  if (promo.expiresAt && promo.expiresAt.getTime() < Date.now()) return { ok: false, error: "That code has expired." };
  if (promo.maxUses != null && promo.uses >= promo.maxUses) return { ok: false, error: "That code has been fully used." };
  const existing = await prisma.promoRedemption.findUnique({
    where: { userId_promoCodeId: { userId: user.id, promoCodeId: promo.id } },
  });
  if (existing) return { ok: false, error: "You already redeemed this code." };

  if (promo.type === "fixed") {
    const credits = Math.round(promo.value);
    // One batch. The unique (userId, promoCodeId) index stops a second redemption, and everything rolls back on error.
    await runBatch([
      { sql: `UPDATE "PromoCode" SET "uses" = "uses" + 1 WHERE "id" = ?`, params: [promo.id] },
      { sql: `INSERT INTO "PromoRedemption" ("id","userId","promoCodeId","status","createdAt") VALUES (?,?,?,'applied',?)`, params: [newId(), user.id, promo.id, Date.now()] },
      { sql: `UPDATE "User" SET "balanceCredits" = "balanceCredits" + ? WHERE "id" = ?`, params: [credits, user.id] },
    ]);
    revalidatePath("/topup");
    revalidatePath("/overview");
    return { ok: true, message: `${formatUsd(credits)} was added to your balance.` };
  }

  const pending = await prisma.promoRedemption.findFirst({ where: { userId: user.id, status: "pending" } });
  if (pending) return { ok: false, error: "You already have a bonus waiting on your next top-up." };
  await runBatch([
    { sql: `UPDATE "PromoCode" SET "uses" = "uses" + 1 WHERE "id" = ?`, params: [promo.id] },
    { sql: `INSERT INTO "PromoRedemption" ("id","userId","promoCodeId","status","createdAt") VALUES (?,?,?,'pending',?)`, params: [newId(), user.id, promo.id, Date.now()] },
  ]);
  revalidatePath("/topup");
  return { ok: true, message: `${promo.value}% extra will be added on your next top-up.` };
}

export async function claimReferralAction(): Promise<ActionResult> {
  const user = await requireUser();
  // One statement moves the money. It only matches when there is a positive referral balance.
  const [changed] = await runBatch([
    { sql: `UPDATE "User" SET "balanceCredits" = "balanceCredits" + "referralBalance", "referralBalance" = 0 WHERE "id" = ? AND "referralBalance" > 0`, params: [user.id] },
  ]);
  if (changed !== 1) return { ok: false, error: "Nothing is waiting to move." };
  revalidatePath("/referrals");
  revalidatePath("/overview");
  return { ok: true };
}
