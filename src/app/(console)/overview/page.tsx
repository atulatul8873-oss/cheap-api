import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import dynamic from "next/dynamic";
import Link from "next/link";

const SpendChart = dynamic(() => import("@/components/spend-chart").then((mod) => mod.SpendChart), {
  loading: () => <div className="h-52 animate-pulse rounded-lg bg-foreground/5" />,
});
import { Card } from "@/components/ui/card";
import { CopyButton } from "@/components/copy-button";
import { WelcomeKey } from "@/components/welcome-key";
import { spendSeries } from "@/lib/catalog";
import { runwayLabel } from "@/lib/billing";
import { currentTime } from "@/lib/clock";
import { prisma } from "@/lib/db";
import { formatUsd, formatUsdCost, formatWhen, maskKey } from "@/lib/format";
import { appOrigin, requireUser } from "@/lib/guard";

export const metadata = { title: "Overview" };

export default async function OverviewPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const user = await requireUser();
  const params=await searchParams;
  const recentQ=listQuery(params,'recentQ'); const recentWhere={userId:user.id,...(recentQ?{model:{contains:recentQ}}:{})}; const recentWindow=listWindow(params.recentPage,await prisma.requestLog.count({where:recentWhere}));
  const keyQ=listQuery(params,'keyQ'); const keyWhere={userId:user.id,revoked:false,...(keyQ?{name:{contains:keyQ}}:{})}; const keyWindow=listWindow(params.keyPage,await prisma.apiKey.count({where:keyWhere}));
  const since = new Date(currentTime() - 30 * 24 * 60 * 60 * 1000);
  const dayAgo = new Date(currentTime() - 24 * 60 * 60 * 1000);
  const [logs, recent, keys, spent24, totals, activeKeys, origin] = await Promise.all([
    prisma.requestLog.findMany({ where: { userId: user.id, createdAt: { gte: since } }, select: { createdAt: true, costCredits: true } }),
    prisma.requestLog.findMany({ where:recentWhere,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:recentWindow.skip,take:recentWindow.take }),
    prisma.apiKey.findMany({ where:keyWhere,orderBy:[{createdAt:'asc'},{id:'asc'}],skip:keyWindow.skip,take:keyWindow.take }),
    prisma.requestLog.aggregate({ where: { userId: user.id, createdAt: { gte: dayAgo } }, _sum: { costCredits: true } }),
    prisma.requestLog.aggregate({ where: { userId: user.id }, _sum: { costCredits: true }, _count: true }),
    prisma.apiKey.count({ where: { userId: user.id, revoked: false } }),
    appOrigin(),
  ]);
  const series = spendSeries(logs);
  const defaultKey = keys[0];

  return (
    <div className="space-y-6">
      <WelcomeKey />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-sm text-muted">Balance</h1>
          <p className="mt-1 font-mono text-3xl tabular-nums tracking-tight">{formatUsd(user.balanceCredits)}</p>
          <p className="mt-1 text-sm text-muted">{runwayLabel(user.balanceCredits, series["7"].map((row) => row.credits))}</p>
        </div>
        <Link href="/topup" className="inline-flex h-8 items-center rounded-lg bg-foreground px-3 text-sm font-medium text-background">Top up</Link>
      </div>
      <Card className="grid gap-4 p-4 md:grid-cols-2">
        <div>
          <p className="text-xs text-muted">Your API key</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <code className="font-mono text-sm">{defaultKey ? maskKey(defaultKey.prefix, defaultKey.last4) : "No active key"}</code>
            <span className="text-xs text-muted">Shown once when created</span>
          </div>
        </div>
        <div>
          <p className="text-xs text-muted">Base URL</p>
          <div className="mt-2 flex items-center justify-between gap-3">
            <code className="font-mono text-sm">{origin}/v1</code>
            <CopyButton value={`${origin}/v1`} />
          </div>
        </div>
      </Card>
      <Card className="p-4"><SpendChart series={series} /></Card>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Spent in 24 hours", formatUsdCost(spent24._sum.costCredits ?? 0)],
          ["Spent overall", formatUsdCost(totals._sum.costCredits ?? 0)],
          ["Total requests", String(totals._count)],
          ["Active keys", String(activeKeys)],
        ].map(([label, value]) => (
          <Card key={label} className="p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-2 font-mono text-2xl tabular-nums tracking-tight">{value}</p>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
        <Card className="overflow-x-auto p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-medium">Recent requests</h2><Link href="/requests" className="text-sm text-muted hover:text-foreground">All requests</Link></div>
          <ListSearch path={'/overview'} q={recentQ} params={params} queryKey="recentQ" pageKey="recentPage" label="Search recent requests"/><table className="data-table min-w-[640px]">
            <thead><tr>{["Time", "Model", "Input", "Cached", "Output", "Total"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
            <tbody>
              {recent.length === 0 ? <tr><td className="text-muted" colSpan={6}>No requests yet.</td></tr> : recent.map((row) => (
                <tr key={row.id}>
                  <td className="text-xs text-muted">{formatWhen(row.createdAt)}</td>
                  <td>{row.model}</td>
                  <td className="font-mono text-xs">{row.inputTokens.toLocaleString()}</td>
                  <td className="font-mono text-xs">{row.cacheReadTokens.toLocaleString()}</td>
                  <td className="font-mono text-xs">{row.outputTokens.toLocaleString()}</td>
                  <td className="font-mono text-xs">{formatUsdCost(row.costCredits)}</td>
                </tr>
              ))}
            </tbody>
          </table><ListPager path={'/overview'} window={recentWindow} params={params} pageKey="recentPage" label="Recent requests"/>
        </Card>
        <Card className="p-4">
          <div className="mb-3 flex items-center justify-between"><h2 className="font-medium">API keys</h2><Link href="/keys" className="text-sm text-muted hover:text-foreground">All keys</Link></div>
          <div className="space-y-3">
            <ListSearch path={'/overview'} q={keyQ} params={params} queryKey="keyQ" pageKey="keyPage" label="Search active API keys"/>
            {keys.map((key) => (
              <div key={key.id} className="flex items-center justify-between gap-3 text-sm">
                <div><p>{key.name}</p><p className="font-mono text-xs text-muted">{maskKey(key.prefix, key.last4)}</p></div>
                <span className="text-xs text-success">Active</span>
              </div>
            ))}<ListPager path={'/overview'} window={keyWindow} params={params} pageKey="keyPage" label="API keys"/>
          </div>
        </Card>
      </div>
    </div>
  );
}
