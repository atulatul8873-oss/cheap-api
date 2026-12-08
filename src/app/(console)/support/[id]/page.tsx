import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import { notFound } from "next/navigation";
import { Card } from "@/components/ui/card";
import { ReplyForm } from "@/components/support-forms";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Ticket" };

export default async function TicketPage({ params,searchParams }: { params: Promise<{ id: string }>; searchParams:Promise<ListParams> }) {
  const user = await requireUser();
  const { id } = await params;
  const ticket = await prisma.ticket.findUnique({ where: { id }, include: { user: {select:{email:true}} } });
  if (!ticket || ticket.userId !== user.id) notFound();
  const filters=await searchParams;
  const q=listQuery(filters);
  const where={ticketId:id,...(q ? {body:{contains:q}} : {})};
  const w=listWindow(filters.page,await prisma.ticketMessage.count({where}));
  const messages=await prisma.ticketMessage.findMany({where,orderBy:[{createdAt:'asc'},{id:'asc'}],skip:w.skip,take:w.take,include:{author:{select:{name:true,email:true}}}});
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-lg font-medium tracking-tight">{ticket.subject}</h1>
        <p className="text-sm text-muted">{ticket.status} · {ticket.user.email}</p>
      </div>
      <Card className="space-y-4 p-5">
        <ListSearch path={`/support/${id}`} q={q} label="Search messages" />{messages.map((message) => (
          <article key={message.id}>
            <p className="text-xs text-muted">{message.isAdmin ? "Support" : message.author.name} · {formatWhen(message.createdAt)}</p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{message.body}</p>
          </article>
        ))}
        <ListPager path={`/support/${id}`} params={{q}} window={w}/>
      </Card>
      <Card className="p-5"><ReplyForm ticketId={ticket.id} closed={ticket.status === "closed"} /></Card>
    </div>
  );
}
