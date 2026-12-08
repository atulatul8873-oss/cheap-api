"use client";
import { useState } from 'react';
import { saveSupportContact } from '@/server/support-contact';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
export function SupportContactForm({value}:{value:string}) {
  const [draft,setDraft]=useState(value);
  const [saved,setSaved]=useState(value);
  const [pending,setPending]=useState(false);
  const [result,setResult]=useState<{ok:boolean;message:string}|null>(null);
  async function submit(remove=false){
    if(pending)return;
    if(remove&&!window.confirm('Remove the Telegram link from customer Support?'))return;
    setPending(true);setResult(null);
    try {
      const response=await saveSupportContact(remove?{intent:'remove'}:{intent:'save',telegram:draft});
      setResult(response);
      if(response.ok&&typeof response.value==='string'){setSaved(response.value);setDraft(response.value);}
    } catch {setResult({ok:false,message:'Could not confirm the save. Reload and check the saved link before retrying.'});}
    finally {setPending(false);}
  }
  return <form className="space-y-3" onSubmit={event=>{event.preventDefault();void submit();}}>
    <label className="block text-sm">Telegram link<Input className="mt-2" name="telegram" type="text" maxLength={200} value={draft} onChange={event=>{setDraft(event.target.value);setResult(null);}} disabled={pending} autoCapitalize="off" placeholder="https://t.me/your_username" /></label>
    <p className="text-sm text-muted">Enter a Telegram link or @username. Saving an empty field does not remove an existing link.</p>
    <div className="flex flex-wrap gap-2"><Button disabled={pending||!draft.trim()} type="submit">{pending?'Saving…':'Save Telegram link'}</Button>{saved&&<Button type="button" variant="outline" disabled={pending} onClick={()=>void submit(true)}>Remove Telegram link</Button>}</div>
    {result && <p role="status" className={result.ok?'text-sm text-success':'text-sm text-danger'}>{result.message}</p>}
  </form>;
}
