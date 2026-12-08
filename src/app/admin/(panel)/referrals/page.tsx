import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import {adminHref} from '@/lib/admin-path';
import { prisma } from "@/lib/db";
import { formatUsd, formatWhen } from "@/lib/format";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Referrals" };

export default async function AdminReferralsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams; const q=listQuery(params);
  const where={referredById:{not:null},...(q?{OR:[{email:{contains:q.toLowerCase()}},{referredBy:{email:{contains:q.toLowerCase()}}},{referredBy:{referralCode:{contains:q}}}]}:{})};
  const w=listWindow(params.page,await prisma.user.count({where}));
  const friends=await prisma.user.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take,select:{id:true,email:true,createdAt:true,referralBonusPaid:true,referredBy:{select:{email:true,referralCode:true,referralEarnedCredits:true,referralBalance:true}}}});
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Referrals</h1>
      <p className="mb-5 text-sm text-muted">Accounts that brought someone in, and whether that friend has topped up.</p>
      <ListSearch path={adminHref('/referrals')} q={q} label="Search customer, referrer email, or code"/>
      {friends.length===0?<p className="text-muted">No matching referrals.</p>:<ul className="space-y-3">{friends.map(friend=><li key={friend.id} className="glass rounded-lg p-4 text-sm">
        <p className="font-medium">{friend.email}</p><p className="text-muted">{friend.referralBonusPaid?'Topped up':'Joined'} · {formatWhen(friend.createdAt)}</p>
        {friend.referredBy && <p className="text-muted">Referred by {friend.referredBy.email} · code {friend.referredBy.referralCode} · earned {formatUsd(friend.referredBy.referralEarnedCredits)} · waiting {formatUsd(friend.referredBy.referralBalance)}</p>}
      </li>)}</ul>}
      <ListPager path={adminHref('/referrals')} params={{q}} window={w}/>
    </div>
  );
}
