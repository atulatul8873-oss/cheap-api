import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import { TopupPanel } from "@/components/topup-panel";
import { prisma } from "@/lib/db";
import { formatUsd, formatWhen } from "@/lib/format";
import { requireUser } from "@/lib/guard";
import { paymentsAreMocked } from "@/lib/payments";
import { getSettings } from "@/lib/settings";

function readTxids(value: string | null) {
  if (!value) return "";
  try {
    const parsed = JSON.parse(value) as unknown;
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string").join(", ") : "";
  } catch {
    return "";
  }
}

export const metadata = { title: "Top up" };

export default async function TopupPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const [user, settings, params] = await Promise.all([requireUser(), getSettings(), searchParams]);
  const q=listQuery(params);
  const where={userId:user.id,...(q?{OR:[{orderId:{contains:q}},{status:{contains:q.toLowerCase()}},{txids:{contains:q}},{coin:{contains:q.toLowerCase()}}]}:{})};
  const w=listWindow(params.page,await prisma.payment.count({where}));
  const payments=await prisma.payment.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take});
  const notice = params.payment === "return"
    ? "Back from checkout. The balance updates when NOWPayments confirms the transfer."
    : params.payment === "cancel"
      ? "The checkout was closed. You can start another one."
      : "";
  return (
    <div>
      <h1 className="text-lg font-medium tracking-tight">Top up</h1>
      <p className="mt-1 mb-5 text-sm text-muted">Balance now: {formatUsd(user.balanceCredits)}. Crypto through {paymentsAreMocked() ? "a local invoice" : "NOWPayments"}.</p>
      <ListSearch path={'/topup'} q={q} label="Search top-up history" />
      <TopupPanel
        minUsd={settings.minTopupUsd}
        referred={Boolean(user.referredById)}
        mock={paymentsAreMocked()}
        notice={notice}
        payments={payments.map((payment) => ({
          id: payment.id,
          amount: `$${payment.amountUsd.toFixed(2)}`,
          credits: formatUsd(payment.credits + payment.bonusCredits),
          status: payment.status,
          when: formatWhen(payment.createdAt),
          raw: payment.rawStatus ?? payment.provider,
          payUrl: payment.payUrl,
          address: payment.address,
          memo: payment.memo,
          network: payment.network,
          cryptoAmount: payment.cryptoAmount,
          txids: readTxids(payment.txids),
        }))}
      />
      <ListPager path={'/topup'} params={{q}} window={w}/>
    </div>
  );
}
