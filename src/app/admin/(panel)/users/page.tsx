import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import {adminHref} from '@/lib/admin-path';
import { UsersAdmin } from "@/components/admin-panels";
import { prisma } from "@/lib/db";
import { formatUsd } from "@/lib/format";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Users" };

export default async function AdminUsersPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams;
  const q=listQuery(params);
  const where=q ? {OR:[{email:{contains:q.toLowerCase()}},{name:{contains:q}}]} : {};
  const w=listWindow(params.page,await prisma.user.count({where}));
  const users=await prisma.user.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take,select:{id:true,email:true,name:true,role:true,banned:true,balanceCredits:true}});
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Users</h1>
      <ListSearch path={adminHref('/users')} q={q} label="Search users by name or email" />
      <p className="mb-5 text-sm text-muted">Adjust balances or disable an account. Disabling it ends both customer and operator sessions.</p>
      <UsersAdmin users={users.map((user) => ({ id: user.id, email: user.email, name: user.name, role: user.role, banned: user.banned, balance: formatUsd(user.balanceCredits), balanceCredits: user.balanceCredits }))} />
      <ListPager path={adminHref('/users')} params={{q}} window={w}/>
    </div>
  );
}
