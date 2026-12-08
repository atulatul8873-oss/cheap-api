import { getSettings } from "@/lib/settings";
import { prisma } from "@/lib/db";
import { runBatch, type Statement } from "@/lib/atomic";

const CREDIT_STATUSES = new Set(["finished", "confirmed", "success", "paid", "overpaid"]);
const FAIL_STATUSES = new Set(["failed", "expired", "refunded"]);

export type ApplyResult = {
  outcome: "credited" | "duplicate" | "failed" | "pending" | "missing";
  bonusCredits?: number;
};

export async function applyPaymentStatus(input: {
  orderId: string;
  externalId?: string | null;
  paymentStatus: string;
  txids?: string[];
  paidUsd?: number | null;
  nowPayments?: { invoiceId: unknown; price: unknown; currency: unknown; payCurrency: unknown; due: unknown; paid: unknown; paidCurrency: unknown };
}): Promise<ApplyResult> {
  const status = input.paymentStatus.toLowerCase();
  const payment = await prisma.payment.findUnique({ where: { orderId: input.orderId } });
  if (!payment) return { outcome: "missing" };
  if (payment.status === "credited") return { outcome: "duplicate" };
  if (input.nowPayments && payment.provider !== 'nowpayments') return { outcome:'missing' };
  if (input.nowPayments && CREDIT_STATUSES.has(status)) {
    const p = input.nowPayments;
    const numeric = (v: unknown) => typeof v === 'number' || (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v)) ? Number(v) : NaN;
    const due = numeric(p.due), paid = numeric(p.paid);
    const coin = typeof p.payCurrency === 'string' ? p.payCurrency.toLowerCase() : '';
    const invoiceId = typeof p.invoiceId === 'number' || typeof p.invoiceId === 'string' ? String(p.invoiceId) : '';
    if (status !== 'finished' || !invoiceId || invoiceId !== payment.externalId || !input.externalId || String(p.currency).toLowerCase() !== 'usd' || numeric(p.price) !== payment.amountUsd || !coin || (payment.coin && payment.coin.toLowerCase() !== coin) || (p.paidCurrency != null && String(p.paidCurrency).toLowerCase() !== coin) || !Number.isFinite(due) || !Number.isFinite(paid) || due <= 0 || paid < due) {
      await prisma.payment.updateMany({where:{id:payment.id,status:'pending'},data:{rawStatus:status === 'finished' ? 'finished_needs_review' : status}});
      return {outcome:'pending'};
    }
    input.paidUsd = payment.amountUsd;
  }
  const interimId = input.nowPayments ? payment.externalId : input.externalId ?? payment.externalId;

  // Single-row updates are atomic on their own. Each one only applies while the payment is still pending.
  if (FAIL_STATUSES.has(status)) {
    await prisma.payment.updateMany({
      where: { id: payment.id, status: "pending" },
      data: {
        status: "failed",
        rawStatus: status,
        externalId: interimId,
        txids: input.txids?.length ? JSON.stringify(input.txids) : payment.txids,
        paidUsd: input.paidUsd ?? payment.paidUsd,
      },
    });
    return { outcome: "failed" };
  }

  if (!CREDIT_STATUSES.has(status)) {
    if (payment.status === "pending") {
      await prisma.payment.updateMany({
        where: { id: payment.id, status: 'pending' },
        data: {
          rawStatus: status,
          externalId: interimId,
          txids: input.txids?.length ? JSON.stringify(input.txids) : payment.txids,
          paidUsd: input.paidUsd ?? payment.paidUsd,
        },
      });
    }
    return { outcome: "pending" };
  }

  // Reads happen before the batch. The batch itself only applies while the payment is still pending.
  const settings = await getSettings();
  const promo = await prisma.promoRedemption.findFirst({
    where: { userId: payment.userId, status: "pending", promoCode: { type: "percent", active: true } },
    include: { promoCode: true },
    orderBy: { createdAt: "asc" },
  });
  const bonus = promo ? Math.round((payment.credits * promo.promoCode.value) / 100) : 0;

  const user = await prisma.user.findUnique({ where: { id: payment.userId } });
  let referrerId: string | null = null;
  let referralGain = 0;
  let markBonusPaid = false;
  if (user?.referredById) {
    const referrer = await prisma.user.findUnique({ where: { id: user.referredById } });
    const sameIp = Boolean(user.signupIp) && (user.signupIp === referrer?.signupIp || user.signupIp === referrer?.lastIp);
    if (referrer && !sameIp && !referrer.banned) {
      referralGain = Math.round((payment.amountUsd * 1_000_000 * settings.referralCommissionPercent) / 100);
      referrerId = referrer.id;
      markBonusPaid = !user.referralBonusPaid;
    }
  }

  // Order matters. The first statements check that the payment is still pending.
  // The payment is marked credited LAST. A duplicate webhook sees "credited" and changes nothing.
  const guard = `EXISTS (SELECT 1 FROM "Payment" WHERE "id" = ? AND "status" = 'pending')`;
  const statements: Statement[] = [
    {
      sql: `UPDATE "User" SET "balanceCredits" = "balanceCredits" + ? WHERE "id" = ? AND ${guard}`,
      params: [payment.credits + bonus, payment.userId, payment.id],
    },
  ];
  if (promo) {
    statements.push({
      sql: `UPDATE "PromoRedemption" SET "status" = 'applied', "paymentId" = ? WHERE "id" = ? AND ${guard}`,
      params: [payment.id, promo.id, payment.id],
    });
  }
  if (referrerId && referralGain > 0) {
    statements.push({
      sql: `UPDATE "User" SET "referralBalance" = "referralBalance" + ?, "referralEarnedCredits" = "referralEarnedCredits" + ? WHERE "id" = ? AND ${guard}`,
      params: [referralGain, referralGain, referrerId, payment.id],
    });
  }
  if (user && markBonusPaid) {
    statements.push({
      sql: `UPDATE "User" SET "referralBonusPaid" = 1 WHERE "id" = ? AND ${guard}`,
      params: [user.id, payment.id],
    });
  }
  statements.push({
    sql: `UPDATE "Payment" SET "status" = 'credited', "creditedAt" = ?, "bonusCredits" = ?, "rawStatus" = ?, "promoCode" = ?, "externalId" = ?, "txids" = ?, "paidUsd" = ? WHERE "id" = ? AND "status" = 'pending'`,
    params: [
      Date.now(),
      bonus,
      status,
      promo?.promoCode.code ?? payment.promoCode,
      input.externalId ?? payment.externalId,
      input.txids?.length ? JSON.stringify(input.txids) : payment.txids,
      input.paidUsd ?? payment.paidUsd,
      payment.id,
    ],
  });

  const changes = await runBatch(statements);
  if (changes[changes.length - 1] !== 1) return { outcome: "duplicate" };
  return { outcome: "credited", bonusCredits: bonus };
}
