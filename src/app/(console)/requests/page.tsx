import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import Link from "next/link";
import { currentTime } from "@/lib/clock";
import { prisma } from "@/lib/db";
import { formatUsdCost, formatWhen } from "@/lib/format";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Requests" };

const periods = [
  { id: "24h", label: "24 hours", ms: 24 * 60 * 60 * 1000 },
  { id: "7d", label: "7 days", ms: 7 * 24 * 60 * 60 * 1000 },
  { id: "30d", label: "30 days", ms: 30 * 24 * 60 * 60 * 1000 },
  { id: "all", label: "All", ms: 0 },
];

export default async function RequestsPage({ searchParams }: { searchParams: Promise<ListParams> }) {
  const user = await requireUser();
  const params = await searchParams;
  const period = periods.find((item) => item.id === params.period) ?? periods[1];
  const q=listQuery(params);
  const key=typeof params.key === 'string' ? params.key : '';
  const model=typeof params.model === 'string' ? params.model : '';
  const where = {
    userId: user.id,
    ...(q ? {OR:[{model:{contains:q}},{apiKey:{name:{contains:q}}},{error:{contains:q}}]} : {}),
    ...(period.ms ? { createdAt: { gte: new Date(currentTime() - period.ms) } } : {}),
    ...(key ? { apiKeyId: key } : {}),
    ...(model ? { model } : {}),
  };
  const {page,pages,skip,take}=listWindow(params.page,await prisma.requestLog.count({where}));
  const [rows, keys, models, summary] = await Promise.all([
    prisma.requestLog.findMany({ where, orderBy: [{ createdAt: "desc" },{id:"desc"}], skip, take, include: { apiKey: { select: { name: true } } } }),
    prisma.apiKey.findMany({ where: { userId: user.id }, select: { id: true, name: true } }),
    prisma.requestLog.findMany({ where: { userId: user.id }, distinct: ["model"], select: { model: true } }),
    prisma.requestLog.aggregate({ where, _sum: { costCredits: true, inputTokens: true, outputTokens: true }, _count: true }),
  ]);
  const query = (extra: Record<string, string>) => {
    const next = new URLSearchParams();
    if (period.id !== "7d") next.set("period", period.id);
    if (q) next.set("q",q);
    if (key) next.set("key",key);
    if (model) next.set("model",model);
    for (const [key, value] of Object.entries(extra)) next.set(key, value);
    const text = next.toString();
    return text ? `/requests?${text}` : "/requests";
  };

  return (
    <div className="space-y-4">
      <h1 className="text-lg font-medium tracking-tight">Requests</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        {periods.map((item) => <Link key={item.id} href={query({ period: item.id, page: "1" })} className={`inline-flex h-8 items-center rounded-lg border px-3 ${period.id === item.id ? "border-foreground bg-foreground text-background" : "border-border text-muted"}`}>{item.label}</Link>)}
        <form className="flex flex-wrap gap-2" action="/requests">
          <input type="hidden" name="period" value={period.id} />
          <select name="key" defaultValue={key} className="h-8 rounded-lg border border-border bg-card px-2 text-xs">
            <option value="">All keys</option>
            {keys.map((key) => <option key={key.id} value={key.id}>{key.name}</option>)}
          </select>
          <select name="model" defaultValue={model} className="h-8 rounded-lg border border-border bg-card px-2 text-xs">
            <option value="">All models</option>
            {models.map((model) => <option key={model.model}>{model.model}</option>)}
          </select>
          <input type="search" aria-label="Search requests" name="q" defaultValue={q} maxLength={120} placeholder="Search requests" className="h-8 rounded-lg border border-border bg-card px-2 text-xs"/><button className="rounded-lg border border-border px-3 text-xs">Search</button>
        </form>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Requests" value={String(summary._count)} />
        <Stat label="Spend" value={formatUsdCost(summary._sum.costCredits ?? 0)} />
        <Stat label="Tokens" value={((summary._sum.inputTokens ?? 0) + (summary._sum.outputTokens ?? 0)).toLocaleString()} />
      </div>
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="data-table min-w-[880px]">
          <thead><tr>{["Time", "Model", "Key", "Input", "Cached", "Written", "Output", "Cost", "Status"].map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td className="text-muted" colSpan={9}>No requests in this view.</td></tr> : rows.map((row) => (
              <tr key={row.id}>
                <td className="text-xs text-muted">{formatWhen(row.createdAt)}</td>
                <td>{row.model}</td>
                <td className="text-xs">{row.apiKey?.name ?? "—"}</td>
                <td className="font-mono text-xs">{(row.error === 'Free model; token usage unavailable or unverified' || row.error === 'Completed reply; reserved charge; token usage unverified') ? '—' : row.inputTokens.toLocaleString()}</td>
                <td className="font-mono text-xs">{(row.error === 'Free model; token usage unavailable or unverified' || row.error === 'Completed reply; reserved charge; token usage unverified') ? '—' : row.cacheReadTokens.toLocaleString()}</td>
                <td className="font-mono text-xs">{(row.error === 'Free model; token usage unavailable or unverified' || row.error === 'Completed reply; reserved charge; token usage unverified') ? '—' : row.cacheWriteTokens.toLocaleString()}</td>
                <td className="font-mono text-xs">{(row.error === 'Free model; token usage unavailable or unverified' || row.error === 'Completed reply; reserved charge; token usage unverified') ? '—' : row.outputTokens.toLocaleString()}</td>
                <td className="font-mono text-xs">{row.costCredits === 0 && row.error?.startsWith('Free model') ? <span title={row.error}>Free · $0</span> : formatUsdCost(row.costCredits)}</td>
                <td className="font-mono text-xs">{row.error === 'Usage reported; charge capped at reservation' ? '200 · Charge capped' : row.error === 'Usage reported; provider exceeded requested token limits' ? '200 · Provider exceeded limit' : row.error === 'Completed reply; reserved charge; token usage unverified' ? '200 · Usage unverified' : row.error?.startsWith('Auto-approved reservation') ? 'Reserved charge · usage unverified' : row.status === 409 && row.error?.startsWith('Manual billing adjustment') ? 'Manual adjustment' : row.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted">Page {page} of {pages}</span>
        <div className="flex gap-3">
          {page > 1 ? <Link href={query({ page: String(page - 1) })}>Previous</Link> : null}
          {page < pages ? <Link href={query({ page: String(page + 1) })}>Next</Link> : null}
        </div>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg border border-border p-4"><p className="text-xs text-muted">{label}</p><p className="mt-2 font-mono text-2xl tabular-nums tracking-tight">{value}</p></div>;
}
