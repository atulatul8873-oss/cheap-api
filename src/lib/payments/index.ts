import { paymentsAreMock } from "@/lib/env";
import { verifyNowPaymentsSignature } from "@/lib/payments/signature";
import { applyPaymentStatus } from "@/lib/payments/apply";
import { PaymentConfigError, type PaymentDriver } from "@/lib/payments/types";

const mockDriver: PaymentDriver = {
  name: "mock",
  async createInvoice({ orderId }) {
    return { externalId: `mock_${orderId}`, payUrl: null, address: null, memo: null, coin: null, network: null, cryptoAmount: null };
  },
};

const nowPaymentsDriver: PaymentDriver = {
  name: "nowpayments",
  async createInvoice(input) {
    const apiKey = process.env.NOWPAYMENTS_API_KEY?.trim();
    if (!apiKey) throw new PaymentConfigError("Set NOWPAYMENTS_API_KEY.");
    const response = await fetch("https://api.nowpayments.io/v1/invoice", {
      method: "POST",
      headers: { "x-api-key": apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        price_amount: input.amountUsd,
        price_currency: "usd",
        ...(input.payCurrency ? { pay_currency: input.payCurrency } : {}),
        order_id: input.orderId,
        order_description: input.description,
        ipn_callback_url: input.ipnUrl,
        success_url: input.successUrl,
        cancel_url: input.cancelUrl,
      }),
      signal: AbortSignal.timeout(20_000),
      redirect: "manual",
    });
    const payload = (await response.json().catch(() => null)) as { id?: string | number; invoice_url?: string; pay_currency?: string; message?: string } | null;
    if (!response.ok || !payload?.id || typeof payload.invoice_url !== "string") throw new PaymentConfigError(response.status === 401 || response.status === 403 ? "NOWPayments authentication failed. Contact support." : "NOWPayments could not create an invoice.");
    if (input.payCurrency && payload.pay_currency?.toLowerCase() !== input.payCurrency) throw new PaymentConfigError("NOWPayments could not confirm this coin and network. Choose another option.");
    const checkout = new URL(payload.invoice_url);
    if (checkout.protocol !== "https:" || checkout.username || checkout.password || !(checkout.hostname === "nowpayments.io" || checkout.hostname.endsWith(".nowpayments.io"))) throw new PaymentConfigError("NOWPayments returned an invalid checkout link.");
    return { externalId: String(payload.id), payUrl: checkout.href };
  },
};

export function paymentMode(): "nowpayments" | "mock" {
  const mode = process.env.PAYMENTS_MODE || "nowpayments";
  if (mode === "mock" && paymentsAreMock()) return "mock";
  return "nowpayments";
}

export function getPaymentDriver(): PaymentDriver {
  return paymentMode() === "mock" ? mockDriver : nowPaymentsDriver;
}

export function paymentsAreMocked(): boolean {
  return paymentsAreMock();
}

export async function processIpn(rawBody: string, signature: string | null) {
  const secret = process.env.NOWPAYMENTS_IPN_SECRET?.trim() || "";
  if (!verifyNowPaymentsSignature(rawBody, signature, secret)) {
    return { status: 401, body: { error: "Invalid signature" } };
  }
  let payload: { order_id?: unknown; payment_status?: unknown; payment_id?: unknown; invoice_id?: unknown; price_amount?: unknown; price_currency?: unknown; pay_currency?: unknown; pay_amount?: unknown; actually_paid?: unknown; actually_paid_currency?: unknown };
  try {
    payload = JSON.parse(rawBody) as typeof payload;
  } catch {
    return { status: 400, body: { error: "Invalid JSON" } };
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return { status: 400, body: { error: "Invalid payment payload" } };
  const orderId = typeof payload.order_id === "string" ? payload.order_id : "";
  const paymentStatus = typeof payload.payment_status === "string" ? payload.payment_status : "";
  if (!orderId || !paymentStatus) return { status: 400, body: { error: "Missing order_id or payment_status" } };
  const result = await applyPaymentStatus({
    orderId,
    paymentStatus,
    externalId: payload.payment_id == null ? null : String(payload.payment_id),
    nowPayments: { invoiceId: payload.invoice_id, price: payload.price_amount, currency: payload.price_currency, payCurrency: payload.pay_currency, due: payload.pay_amount, paid: payload.actually_paid, paidCurrency: payload.actually_paid_currency },
  });
  return { status: 200, body: { ok: true, ...result } };
}
