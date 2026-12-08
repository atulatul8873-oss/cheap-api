import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import Link from "next/link";
import { adminHref } from "@/lib/admin-path";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Support tickets" };

export default async function TicketsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams;
  const q=listQuery(params);
  const where=q ? {OR:[{user:{email:{contains:q.toLowerCase()}}},{subject:{contains:q}},{status:{contains:q.toLowerCase()}}]} : {};
  const w=listWindow(params.page,await prisma.ticket.count({where}));
  const tickets=await prisma.ticket.findMany({where,orderBy:[{updatedAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take,include:{user:{select:{email:true}}}});
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Support tickets</h1>
      <ListSearch path={adminHref('/tickets')} q={q} label="Search subject, customer email, or status" />
      <p className="mb-5 text-sm text-muted">Replies here show up on the customer’s ticket as support.</p>
      {tickets.length === 0 ? <p className="glass rounded-lg px-5 py-10 text-sm text-muted">No tickets yet.</p> : (
        <ul className="glass divide-y divide-border rounded-lg px-4">
          {tickets.map((ticket) => (
            <li key={ticket.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <Link href={adminHref(`/tickets/${ticket.id}`)} className="font-medium hover:text-foreground">{ticket.subject}</Link>
              <span className="text-xs text-muted">{ticket.user.email} · {ticket.status} · {formatWhen(ticket.updatedAt)}</span>
            </li>
          ))}
        </ul>
      )}
      <ListPager path={adminHref('/tickets')} params={{q}} window={w}/>
    </div>
  );
}
