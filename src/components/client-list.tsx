"use client";
import {useState} from 'react';
import {listWindow,LIST_SIZE} from '@/lib/list-page';
export function useClientList<T>(items: readonly T[], searchable:(item:T)=>string,take=LIST_SIZE){
  const [q,setQuery]=useState(''); const [page,setPage]=useState(1);
  const filtered=items.filter(item=>searchable(item).toLowerCase().includes(q.trim().toLowerCase()));
  const w=listWindow(String(page),filtered.length,take);
  return {q,setQuery:(v:string)=>{setQuery(v);setPage(1);},setPage,w,items:filtered.slice(w.skip,w.skip+w.take)};
}
type Controls = ReturnType<typeof useClientList<unknown>>;
export function ClientSearch({list,label}:{list:Controls;label:string}){
  return <label className="my-3 block text-sm sm:max-w-sm">{label}<input type="search" value={list.q} maxLength={120} onChange={e=>list.setQuery(e.target.value)} className="mt-1 block h-9 w-full rounded-lg border border-border bg-background px-3"/></label>;
}
export function ClientPager({list,label}:{list:Controls;label:string}){
  const {w,setPage}=list; const css='rounded-lg border border-border px-3 py-1.5';
  return <nav aria-label={`${label} pagination`} className="my-3 flex flex-wrap items-center gap-2 text-sm"><span className="mr-auto text-muted">{w.total?`${w.skip+1}–${Math.min(w.total,w.skip+w.take)} of ${w.total}`:'0 results'} · Page {w.page} of {w.pages}</span>{w.page>1&&<button type="button" className={css} onClick={()=>setPage(w.page-1)}>Previous</button>}{w.page<w.pages&&<button type="button" className={css} onClick={()=>setPage(w.page+1)}>Next</button>}</nav>;
}
