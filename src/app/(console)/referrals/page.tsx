import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import { Card } from "@/components/ui/card";
import { ReferralActions } from "@/components/referral-actions";
import { prisma } from "@/lib/db";
import { formatUsd } from "@/lib/format";
import { appOrigin, requireUser } from "@/lib/guard";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "Referrals" };

export default async function ReferralsPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const user = await requireUser();
  const params=await searchParams; const q=listQuery(params);
  const scope={referredById:user.id};
  const where={...scope,...(q?{email:{startsWith:q.toLowerCase().slice(0,2)}}:{})};
  const w=listWindow(params.page,await prisma.user.count({where}));
  const totalFriends=await prisma.user.count({where:scope});
  const [settings, origin, friends] = await Promise.all([
    getSettings(),
    appOrigin(),
    prisma.user.findMany({ where, skip:w.skip,take:w.take,orderBy:[{createdAt:'desc'},{id:'desc'}],select: { email: true, createdAt: true, referralBonusPaid: true } }),
  ]);
  const money = (micros: number) => formatUsd(micros);
  return (
    <div className="space-y-4">
      <h1 className="text-lg font-medium tracking-tight">Referrals</h1>
      <p className="max-w-2xl text-sm text-muted">Friends who join with your link get 5% off future top-ups. You earn {settings.referralCommissionPercent}% of what they pay on eligible top-ups. No signup credit or fixed bonus. Same-IP signups are ignored.</p>
      <Card className="space-y-4 p-5">
        <ReferralActions link={`${origin}/signup?ref=${user.referralCode}`} canClaim={user.referralBalance > 0} />
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Friends" value={String(totalFriends)} />
          <Stat label="Waiting" value={money(user.referralBalance)} />
          <Stat label="Earned" value={money(user.referralEarnedCredits)} />
        </div>
      </Card>
      <Card className="p-5">
        <h2 className="font-medium">Friends</h2><ListSearch path="/referrals" q={q} label="Search by visible email initials"/>
        {friends.length === 0 ? <p className="mt-2 text-sm text-muted">No matching referrals.</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {friends.map((friend) => <li key={friend.email} className="flex justify-between gap-3"><span>{maskEmail(friend.email)}</span><span className="text-muted">{friend.referralBonusPaid ? "Topped up" : "Joined"}</span></li>)}
          </ul>
        )}
        <ListPager path="/referrals" params={{q}} window={w}/>
      </Card>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return <div><p className="text-xs text-muted">{label}</p><p className="font-mono text-xl">{value}</p></div>;
}

function maskEmail(email: string) {
  const [name, host] = email.split("@");
  return `${name.slice(0, 2)}…@${host}`;
}
