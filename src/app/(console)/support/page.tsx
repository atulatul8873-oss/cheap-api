import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import Link from "next/link";
import { ExternalLink, Send } from 'lucide-react';
import { normalizeTelegramUrl, TELEGRAM_SUPPORT_KEY } from '@/lib/support-contact';
import { Card } from "@/components/ui/card";
import { NewTicketForm } from "@/components/support-forms";
import { prisma } from "@/lib/db";
import { formatWhen } from "@/lib/format";
import { requireUser } from "@/lib/guard";

export const metadata = { title: "Support" };

export default async function SupportPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const user = await requireUser();
  const params=await searchParams;
  const q=listQuery(params);
  const where={userId:user.id,...(q ? {OR:[{subject:{contains:q}},{status:{contains:q.toLowerCase()}}]} : {})};
  const w=listWindow(params.page,await prisma.ticket.count({where}));
  const [tickets,contact]=await Promise.all([
    prisma.ticket.findMany({where,orderBy:[{updatedAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take}),
    prisma.setting.findUnique({where:{key:TELEGRAM_SUPPORT_KEY},select:{value:true}}),
  ]);
  const telegram=normalizeTelegramUrl(contact?.value ?? '');
  return (
    <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
      <Card className="p-5">
        <h1 className="text-lg font-medium tracking-tight">Support</h1>
        <p className="mt-1 mb-4 text-sm text-muted">Open a ticket and the reply shows in the same thread.</p>
        {telegram && <section className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-foreground/5 p-3">
          <Send className="size-5 shrink-0 text-accent" aria-hidden="true" />
          <div className="min-w-0 flex-1"><h2 className="text-sm font-medium">Telegram support</h2><p className="text-xs text-muted">Contact the Apiproton team.</p></div>
          <a href={telegram} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm hover:bg-foreground/5">Open Telegram <ExternalLink className="size-3.5" aria-hidden="true" /></a>
        </section>}
        <NewTicketForm />
      </Card>
      <Card className="p-5">
        <h2 className="font-medium">Tickets</h2><ListSearch path={'/support'} q={q} label="Search tickets" />
        <ul className="mt-3 divide-y divide-border">
          {tickets.length === 0 ? <li className="py-4 text-sm text-muted">No tickets yet.</li> : tickets.map((ticket) => (
            <li key={ticket.id} className="flex items-center justify-between gap-3 py-3 text-sm">
              <Link href={`/support/${ticket.id}`} className="font-medium hover:text-foreground">{ticket.subject}</Link>
              <span className="text-xs text-muted">{ticket.status} · {formatWhen(ticket.updatedAt)}</span>
            </li>
          ))}
        </ul><ListPager path={'/support'} params={{q}} window={w}/>
      </Card>
    </div>
  );
}
