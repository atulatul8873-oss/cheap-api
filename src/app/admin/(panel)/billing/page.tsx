import {ListSearch,ListPager} from '@/components/list-controls';
import {listQuery,listWindow,type ListParams} from '@/lib/list-page';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/guard';
import { adminHref } from '@/lib/admin-path';
import { countUnresolvedHolds, listUnresolvedHolds, reconcileBillingHold, recoverBillingHolds } from '@/lib/billing-holds';

async function reconcile(form: FormData) {
  'use server';
  const admin = await requireAdmin();
  const amount = String(form.get('credits') ?? '');
  const id = String(form.get('id') ?? '');
  const reason = String(form.get('reason') ?? '').trim();
  let ok = false;
  if (/^\d{1,10}$/.test(amount) && /^[a-f0-9]{32}$/.test(id) && reason) {
    ok = await reconcileBillingHold(id,Number(amount),admin.id,reason).catch(() => false);
  }
  redirect(`${adminHref('/billing')}?result=${ok ? 'applied' : 'not-applied'}`);
}

export default async function Billing({searchParams}: {searchParams:Promise<ListParams>}) {
  await requireAdmin();
  const params=await searchParams; const {result}=params; const q=listQuery(params);
  let holds: Awaited<ReturnType<typeof listUnresolvedHolds>>;
  let w:ReturnType<typeof listWindow>;
  try { await recoverBillingHolds(); w=listWindow(params.page,await countUnresolvedHolds(q)); holds=await listUnresolvedHolds(q,w.skip,w.take); }
  catch { return <section><h1>Billing reconciliation</h1><p>Billing records are unavailable. Check database connectivity and billing migrations.</p></section>; }
  return <section className="space-y-4">
    <h1 className="text-2xl font-semibold">Billing reconciliation</h1><ListSearch path={adminHref('/billing')} q={q} label="Search model, hold, user ID, or status"/>
    <p>Pending holds are not final charges. Resolve flagged items only after checking the provider’s records. Enter the final debit in microdollars (1 USD = 1,000,000); the remainder is returned.</p>
    {result && <p role="status">{result === 'applied' ? 'Adjustment applied and audited.' : 'Adjustment not applied. Check the hold state, reason and amount.'}</p>}
    {holds.length === 0 && <p>No unresolved holds.</p>}
    {holds.map(h => <article key={h.id} className="space-y-2 rounded border p-4">
      <h2 className="font-medium">{h.model} · {h.endpoint} · {h.status}</h2>
      <p>Hold {h.id} · {h.reservedCredits} microdollars · {h.reason ?? 'Awaiting provider usage'}</p>
      <details><summary>Accounting snapshot</summary><pre className="whitespace-pre-wrap">{h.priceSnapshot}{'\n'}{h.requestBounds}</pre><p>Customer: {h.userId} · Key: {h.apiKeyId}</p></details>
      {h.status === 'reconcile' && <form action={reconcile} className="flex flex-wrap gap-3 items-end">
        <input type="hidden" name="id" value={h.id}/>
        <label>Final debit (microdollars)<input className="block rounded border p-2" type="number" name="credits" required min={0} max={h.reservedCredits} step={1}/></label>
        <label>Evidence / reason<input className="block rounded border p-2" name="reason" required maxLength={500}/></label>
        <button className="rounded border p-2" type="submit">Apply adjustment</button>
      </form>}
    </article>)}
    <ListPager path={adminHref('/billing')} params={{q}} window={w}/>
  </section>;
}
