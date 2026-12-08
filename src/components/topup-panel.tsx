"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CryptoPicker } from "@/components/crypto-picker";
import { topupQuote } from '@/lib/payments/referral-discount';
import { DEFAULT_PAY_CURRENCY } from "@/lib/payments/coins";
import { Input } from "@/components/ui/input";
import { createTopupAction, redeemPromoAction, simulatePaymentAction } from "@/server/money";

const chips = [10, 20, 50, 100];

export type TopupRow = {
  id: string;
  amount: string;
  credits: string;
  status: string;
  when: string;
  raw: string;
  payUrl: string | null;
  address: string | null;
  memo: string | null;
  network: string | null;
  cryptoAmount: string | null;
  txids: string;
};

export function TopupPanel({
  minUsd,
  referred,
  mock,
  payments,
  notice,
}: {
  minUsd: number;
  referred: boolean;
  mock: boolean;
  notice: string;
  payments: TopupRow[];
}) {
  const router = useRouter();
  const [amount, setAmount] = useState(String(Math.max(minUsd, 10)));
  const [error, setError] = useState("");
  const [promoMessage, setPromoMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [selection, setSelection] = useState<{coin:string;currency:string}>({coin:'USDT',currency:DEFAULT_PAY_CURRENCY});
  const [created, setCreated] = useState<{ payUrl: string | null; address: string | null; memo: string | null; cryptoAmount: string | null; network: string | null } | null>(null);
  const selectedAmount = Number(amount);
  const quote = referred && Number.isFinite(selectedAmount) && selectedAmount >= minUsd && selectedAmount <= 1000 ? topupQuote(selectedAmount,true) : null;
  const waiting = payments.some((payment) => payment.status === "pending");

  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => router.refresh(), 4000);
    return () => clearInterval(timer);
  }, [waiting, router]);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(280px,0.8fr)]">
      <Card className="p-5">
        <h2 className="font-medium">Amount</h2>
        <p className="mt-1 text-sm text-muted">Funds are added after NOWPayments confirms the transfer. Minimum ${minUsd.toFixed(0)}.</p>
        <label className="mt-4 block text-sm">
          USD
          <Input className="mt-1 font-mono text-lg" value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" />
        </label>
        <div className="mt-3 flex flex-wrap gap-2">
          {chips.map((chip) => (
            <button key={chip} type="button" className="rounded-lg border border-border px-3 py-1.5 text-sm hover:border-foreground" onClick={() => setAmount(String(chip))}>
              ${chip}
            </button>
          ))}
        </div>
        {quote && <p className="mt-4 rounded-xl border border-success/25 bg-success/5 p-3 text-sm"><strong className="text-success">5% referral discount</strong> · Pay ${quote.payUsd.toFixed(2)} before network fees and receive ${quote.creditUsd.toFixed(2)} in balance.</p>}
        <CryptoPicker coin={selection.coin} currency={selection.currency} onChange={(coin,currency)=>setSelection({coin,currency})} disabled={pending} />
        {mock && <p className="mt-2 text-sm text-muted">Local test mode. No wallet is charged.</p>}
        {error ? <p className="mt-3 text-sm text-danger">{error}</p> : null}
        {notice ? <p className="mt-3 text-sm text-muted">{notice}</p> : null}
        {created?.address ? (
          <div className="mt-3 rounded-lg border border-border p-3 text-sm">
            <p className="text-xs text-muted">Deposit address{created.network ? ` Â· ${created.network}` : ""}</p>
            <p className="mt-1 break-all font-mono text-xs">{created.address}</p>
            {created.cryptoAmount ? <p className="mt-2 text-muted">Send {created.cryptoAmount}</p> : null}
            {created.memo ? <p className="mt-1 text-muted">Memo {created.memo}</p> : null}
          </div>
        ) : null}
        {created?.payUrl ? <a className="mt-3 inline-block text-sm text-foreground" href={created.payUrl}>Open the NOWPayments checkout</a> : null}
        <Button
          className="mt-4"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            setError("");
            try {
              const result = await createTopupAction(amount,selection.currency || undefined);
              if (!result.ok) { setError(result.error); return; }
              setCreated({ payUrl: result.payUrl, address: result.address, memo: result.memo, cryptoAmount: result.cryptoAmount, network: result.network });
              if (result.payUrl && !result.address) window.location.href = result.payUrl;
              else router.refresh();
            } catch { setError('Could not start checkout. Please try again.'); }
            finally { setPending(false); }
          }}
        >
          {pending ? "Starting..." : "Continue to payment"}
        </Button>
      </Card>
      <div className="space-y-4">
        <Card className="p-5">
          <h2 className="font-medium">Promo or top-up code</h2>
          <p className="mt-1 text-sm text-muted">Fixed codes add dollars now. Percent codes bonus the next confirmed top-up.</p>
          <form
            className="mt-3 flex gap-2"
            onSubmit={async (event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              const result = await redeemPromoAction(String(data.get("code") ?? ""));
              setPromoMessage(result.ok ? result.message : result.error);
              if (result.ok) router.refresh();
            }}
          >
            <Input name="code" placeholder="Code" className="font-mono uppercase" />
            <Button type="submit" variant="outline">Redeem</Button>
          </form>
          {promoMessage ? <p className="mt-2 text-sm text-muted">{promoMessage}</p> : null}
        </Card>
        <Card className="p-5">
          <h2 className="font-medium">Top-up history</h2>
          {waiting ? <p className="mt-1 text-xs text-muted">Waiting for confirmation. This list refreshes on its own.</p> : null}
          <div className="mt-3 space-y-3">
            {payments.length === 0 ? <p className="text-sm text-muted">No top-ups yet.</p> : null}
            {payments.map((payment) => (
              <div key={payment.id} className="flex items-start justify-between gap-3 border-t border-border pt-3 first:border-t-0 first:pt-0">
                <div>
                  <p className="font-medium">{payment.credits}</p>
                  <p className="text-xs text-muted">{payment.when} Â· {payment.amount} Â· {payment.raw}</p>
                  {payment.address ? <p className="mt-1 break-all font-mono text-[11px] text-muted">{payment.network ? `${payment.network} Â· ` : ""}{payment.address}</p> : null}
                  {payment.txids ? <p className="mt-1 break-all font-mono text-[11px] text-muted">txid {payment.txids}</p> : null}
                </div>
                <div className="text-right">
                  <p className={payment.status === "credited" ? "text-sm text-success" : payment.status === "failed" ? "text-sm text-danger" : "text-sm text-warning"}>{payment.status}</p>
                  {mock && payment.status === "pending" ? (
                    <Button className="mt-2 whitespace-nowrap" size="sm" variant="outline" onClick={async () => { await simulatePaymentAction(payment.id); router.refresh(); }}>
                      Mark paid
                    </Button>
                  ) : null}
                  {payment.payUrl && payment.status === "pending" ? <a className="mt-2 block text-xs text-foreground" href={payment.payUrl}>Open payment</a> : null}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
