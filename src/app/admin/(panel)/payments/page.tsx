import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import {adminHref} from '@/lib/admin-path';
import { prisma } from "@/lib/db";
import { formatUsd, formatWhen } from "@/lib/format";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Payments" };

export default async function PaymentsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams;
  const q=listQuery(params);
  const where=q ? {OR:[{user:{email:{contains:q.toLowerCase()}}},{orderId:{contains:q}},{externalId:{contains:q}},{status:{contains:q.toLowerCase()}},{txids:{contains:q}}]} : {};
  const w=listWindow(params.page,await prisma.payment.count({where}));
  const payments=await prisma.payment.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take,include:{user:{select:{email:true}}}});
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Payments</h1>
      <ListSearch path={adminHref('/payments')} q={q} label="Search email, invoice, status, or transaction" />
      <p className="mb-5 text-sm text-muted">Invoices and the dollars they added. The rail column is the payment provider, not a model host.</p>
      {payments.length === 0 ? <p className="glass rounded-lg px-5 py-10 text-sm text-muted">No payments yet.</p> : (
        <div className="glass overflow-x-auto rounded-lg">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-muted"><tr>{["When", "User", "Amount", "Paid", "Status", "Txid", "Rail"].map((heading) => <th key={heading} className="px-4 py-3 font-medium">{heading}</th>)}</tr></thead>
            <tbody>
              {payments.map((payment) => (
                <tr key={payment.id} className="border-t border-border">
                  <td className="px-4 py-3 text-xs">{formatWhen(payment.createdAt)}</td>
                  <td className="px-4 py-3">{payment.user.email}</td>
                  <td className="px-4 py-3 font-mono">{formatUsd(payment.credits + payment.bonusCredits)}</td>
                  <td className="px-4 py-3 font-mono text-xs">{payment.paidUsd != null ? `$${payment.paidUsd.toFixed(2)}` : "—"}</td>
                  <td className="px-4 py-3">{payment.status}{payment.rawStatus ? <span className="text-muted"> · {payment.rawStatus}</span> : null}</td>
                  <td className="max-w-[180px] truncate px-4 py-3 font-mono text-[11px] text-muted">{payment.txids ?? "—"}</td>
                  <td className="px-4 py-3 text-muted">{payment.provider}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ListPager path={adminHref('/payments')} params={{q}} window={w}/>
    </div>
  );
}
