import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import {adminHref} from '@/lib/admin-path';
import { prisma } from "@/lib/db";
import { currentTime } from "@/lib/clock";
import { formatUsdCost } from "@/lib/format";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams;
  const auditQ=listQuery(params,'auditQ'); const auditWhere=auditQ?{OR:[{action:{contains:auditQ}},{target:{contains:auditQ}}]}:{}; const auditWindow=listWindow(params.auditPage,await prisma.auditLog.count({where:auditWhere}));
  const providerQ=listQuery(params,'providerQ');
  const since = new Date(currentTime() - 30 * 24 * 60 * 60 * 1000);
  const [userCount, newUsers, requestCount, payments, logs, models, audits] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { createdAt: { gte: since } } }),
    prisma.requestLog.count({ where: { createdAt: { gte: since } } }),
    prisma.payment.findMany({ where: { status: "credited" }, select: { amountUsd: true, createdAt: true } }),
    prisma.requestLog.findMany({ where: { createdAt: { gte: since } }, select: { model: true, status: true, costCredits: true } }),
    prisma.model.findMany({ select: { publicName: true, provider: { select: { name: true } } } }),
    prisma.auditLog.findMany({where:auditWhere,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:auditWindow.skip,take:auditWindow.take}),
  ]);
  const revenue = payments.reduce((sum, payment) => sum + payment.amountUsd, 0);
  const revenue30 = payments.filter((payment) => payment.createdAt >= since).reduce((sum, payment) => sum + payment.amountUsd, 0);
  const providerByModel = new Map(models.map((model) => [model.publicName, model.provider.name]));
  const usage = new Map<string, { requests: number; errors: number; credits: number }>();
  for (const log of logs) {
    const name = providerByModel.get(log.model) ?? "Unassigned";
    const row = usage.get(name) ?? { requests: 0, errors: 0, credits: 0 };
    row.requests += 1;
    if (log.status >= 400) row.errors += 1;
    row.credits += log.costCredits;
    usage.set(name, row);
  }
  const rows = [...usage.entries()].sort((a, b) => b[1].requests - a[1].requests);
  const peak = rows[0]?.[1].requests ?? 1;
  const filtered=rows.filter(([name])=>name.toLowerCase().includes(providerQ.toLowerCase()));
  const providerWindow=listWindow(params.providerPage,filtered.length);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-medium tracking-tight">Dashboard</h1>
        <p className="mt-1 text-sm text-muted">Revenue, accounts, and which upstream site the last 30 days of traffic used.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Credited revenue" value={`$${revenue.toFixed(2)}`} hint={`$${revenue30.toFixed(2)} in 30 days`} />
        <Stat label="Users" value={String(userCount)} hint={`${newUsers} new in 30 days`} />
        <Stat label="Requests" value={requestCount.toLocaleString()} hint="Last 30 days" />
        <Stat label="Billed" value={formatUsdCost(logs.reduce((sum, log) => sum + log.costCredits, 0))} hint="Customer spend, 30 days" />
      </div>
      <section className="rounded-lg border border-border p-4">
        <h2 className="font-medium">Provider usage</h2><ListSearch path={adminHref()} q={providerQ} params={params} queryKey="providerQ" pageKey="providerPage" label="Search provider usage"/>
        <p className="mt-1 text-sm text-muted">Grouped from the public model name. Customers do not see these names.</p>
        {filtered.length === 0 ? <p className="mt-6 text-sm text-muted">No requests in the last 30 days.</p> : (
          <ul className="mt-5 space-y-4">
            {filtered.slice(providerWindow.skip,providerWindow.skip+providerWindow.take).map(([name, row]) => (
              <li key={name}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium">{name}</span>
                  <span className="font-mono text-xs text-muted">{row.requests.toLocaleString()} requests · {row.errors} errors · {formatUsdCost(row.credits)}</span>
                </div>
                <div className="mt-2 h-2 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-foreground" style={{ width: `${Math.max(8, Math.round((row.requests / peak) * 100))}%` }} />
                </div>
              </li>
            ))}
          </ul>
        )}
        <ListPager path={adminHref()} window={providerWindow} params={params} pageKey="providerPage" label="Provider usage"/>
      </section>
      <section className="rounded-lg border border-border p-4">
        <h2 className="font-medium">Operator log</h2><ListSearch path={adminHref()} q={auditQ} params={params} queryKey="auditQ" pageKey="auditPage" label="Search operator log"/>
        {audits.length === 0 ? <p className="mt-3 text-sm text-muted">No operator actions yet.</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {audits.map((entry) => (
              <li key={entry.id} className="flex flex-wrap justify-between gap-2 border-t border-border pt-2 first:border-t-0 first:pt-0">
                <span className="font-mono text-xs">{entry.action}{entry.target ? ` · ${entry.target}` : ""}</span>
                <span className="text-xs text-muted">{entry.createdAt.toISOString()}</span>
              </li>
            ))}
          </ul>
        )}
        <ListPager path={adminHref()} window={auditWindow} params={params} pageKey="auditPage" label="Operator log"/>
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <article className="rounded-lg border border-border p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-2 font-mono text-2xl tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </article>
  );
}
