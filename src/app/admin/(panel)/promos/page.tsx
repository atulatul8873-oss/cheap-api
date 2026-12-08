import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import {adminHref} from '@/lib/admin-path';
import { PromoAdmin } from "@/components/admin-panels";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/guard";

export const metadata = { title: "Promo codes" };

export default async function PromosPage({searchParams}:{searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams;
  const q=listQuery(params);
  const where=q ? {code:{contains:q.toUpperCase()}} : {};
  const w=listWindow(params.page,await prisma.promoCode.count({where}));
  const promos=await prisma.promoCode.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take});
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Promo codes</h1>
      <ListSearch path={adminHref('/promos')} q={q} label="Search promo codes" />
      <p className="mb-5 text-sm text-muted">Fixed codes add a dollar amount now. Percent codes bonus the next confirmed top-up.</p>
      <PromoAdmin promos={promos.map((promo) => ({ id: promo.id, code: promo.code, type: promo.type, value: promo.value, uses: promo.uses, active: promo.active }))} />
      <ListPager path={adminHref('/promos')} params={{q}} window={w}/>
    </div>
  );
}
