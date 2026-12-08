import Link from 'next/link';
import {listUrl,type ListParams,type listWindow} from '@/lib/list-page';

type Window = ReturnType<typeof listWindow>;
const link = 'rounded-lg border border-border px-3 py-1.5 hover:bg-foreground/5';
export function ListSearch({path,q,label,params={},queryKey='q',pageKey='page'}:{path:string;q:string;label:string;params?:ListParams;queryKey?:string;pageKey?:string}) {
  return <form action={path} className="mb-4 flex flex-wrap items-end gap-2">
    {Object.entries(params).map(([k,v])=>k!==queryKey&&k!==pageKey&&typeof v==='string'&&v ? <input key={k} type="hidden" name={k} value={v}/> : null)}
    <label className="min-w-0 flex-1 text-sm sm:max-w-sm">{label}<input name={queryKey} type="search" defaultValue={q} maxLength={120} className="mt-1 block h-9 w-full rounded-lg border border-border bg-background px-3"/></label>
    <button className={link}>Search</button>{q&&<Link href={listUrl(path,{...params,[queryKey]:undefined},1,pageKey)} className={link}>Clear</Link>}
  </form>;
}
export function ListPager({path,window:w,params={},label='Results',pageKey='page'}:{path:string;window:Window;params?:ListParams;label?:string;pageKey?:string}) {
  return <nav aria-label={`${label} pagination`} className="my-4 flex flex-wrap items-center gap-2 text-sm">
    <span className="mr-auto text-muted">{w.total ? `${w.skip+1}–${Math.min(w.total,w.skip+w.take)} of ${w.total}` : '0 results'} · Page {w.page} of {w.pages}</span>
    {w.page>1&&<><Link href={listUrl(path,params,1,pageKey)} className={link}>First</Link><Link href={listUrl(path,params,w.page-1,pageKey)} className={link}>Previous</Link></>}
    {w.page<w.pages&&<><Link href={listUrl(path,params,w.page+1,pageKey)} className={link}>Next</Link><Link href={listUrl(path,params,w.pages,pageKey)} className={link}>Last</Link></>}
  </nav>;
}
