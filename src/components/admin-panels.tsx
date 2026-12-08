"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/dialog";
import { adjustBalanceAction, savePromoAction, saveSettingsAction, setBanAction, setPromoActiveAction, setUserBalanceAction, setCustomerPasswordAction } from "@/server/admin";
import { formatUsd } from "@/lib/format";
import { SETTING_DEFAULTS } from "@/lib/setting-defaults";

type AdminUserRow = {id:string;email:string;name:string;role:string;balance:string;balanceCredits:number;banned:boolean};

export function UsersAdmin({ users }: { users: AdminUserRow[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [target,setTarget] = useState<AdminUserRow | null>(null);
  const [balanceError,setBalanceError] = useState('');
  const [saving,setSaving] = useState(false);
  const [passwordTarget,setPasswordTarget] = useState<AdminUserRow|null>(null);
  const [passwordError,setPasswordError] = useState('');
  const [passwordBusy,setPasswordBusy] = useState(false);
  const [notice,setNotice] = useState('');
  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      {notice && <p role="status" className="text-sm text-success">{notice}</p>}
      {users.map((user) => (
        <form key={user.id} className="grid gap-2 rounded-lg border border-border bg-card p-4 xl:grid-cols-[minmax(0,1.4fr)_0.6fr_0.8fr_auto_auto_auto_auto]" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const result = await adjustBalanceAction({ userId: user.id, amountUsd: String(data.get("amount") ?? ""), direction: String(data.get("direction")) === "remove" ? "remove" : "add" });
          setError(result.ok ? "" : result.error);
          if (result.ok) router.refresh();
        }}>
          <div className="min-w-0 break-words"><p className="font-medium">{user.name}</p><p className="text-xs text-muted">{user.email}</p><p className="text-xs text-muted">{user.role} · {user.balance}</p></div>
          <Input name="amount" placeholder="USD" className="font-mono" />
          <select name="direction" className="h-10 rounded-lg border border-border bg-background/70 px-2 text-sm"><option value="add">Add</option><option value="remove">Remove</option></select>
          <Button type="submit" variant="outline">Adjust</Button>
          <Button type="button" variant="outline" onClick={() => {setBalanceError('');setTarget(user);}}>Set balance</Button>
          {user.role==='USER' && <Button type="button" variant="outline" onClick={()=>{setNotice('');setPasswordError('');setPasswordTarget(user);}}>Set password</Button>}
          <Button type="button" variant="ghost" onClick={async () => { const result = await setBanAction(user.id, !user.banned); setError(result.ok ? "" : result.error); router.refresh(); }}>{user.banned ? "Unban" : "Ban"}</Button>
        </form>
      ))}
      <Modal open={Boolean(passwordTarget)} onOpenChange={open=>{if(!open&&!passwordBusy)setPasswordTarget(null);}} title="Set temporary password">
        {passwordTarget && <form className="space-y-3" onSubmit={async e=>{
          e.preventDefault(); if(passwordBusy)return;
          const data=new FormData(e.currentTarget);const password=String(data.get('password')??'');
          if(password!==data.get('confirm')){setPasswordError('Passwords do not match.');return;}
          setPasswordBusy(true);setPasswordError('');
          try{const result=await setCustomerPasswordAction({userId:passwordTarget.id,password});if(!result.ok){setPasswordError(result.error);return;}setNotice(`Temporary password set for ${passwordTarget.email}.`);setPasswordTarget(null);}
          catch{setPasswordError('Could not confirm the reset.');}finally{setPasswordBusy(false);}
        }}>
          <p className="break-all text-sm text-muted">{passwordTarget.email} will be signed out and must replace this password on their next login. Share it privately.</p>
          <label className="block text-sm">Temporary password<Input className="mt-1" name="password" type="password" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
          <label className="block text-sm">Confirm password<Input className="mt-1" name="confirm" type="password" autoComplete="new-password" required /></label>
          {passwordError&&<p role="alert" className="text-sm text-danger">{passwordError}</p>}
          <Button type="submit" disabled={passwordBusy}>{passwordBusy?'Saving…':'Set password and sign out user'}</Button>
        </form>}
      </Modal>
      <Modal open={Boolean(target)} onOpenChange={open => {if(!open && !saving) setTarget(null);}} title="Set available balance">
        {target && <form key={target.id} className="space-y-3" onSubmit={async event => {
          event.preventDefault();
          if(saving) return;
          const data = new FormData(event.currentTarget);
          setSaving(true);
          setBalanceError('');
          try {
            const result = await setUserBalanceAction({userId:target.id,amountUsd:String(data.get('newBalance') ?? ''),expectedCredits:target.balanceCredits});
            if (!result.ok) {setBalanceError(result.error);router.refresh();return;}
            setTarget(null);
            router.refresh();
          } catch {setBalanceError('Could not confirm the change. Refresh before trying again.');}
          finally {setSaving(false);}
        }}>
          <p className="break-all text-sm text-muted">{target.email} · Current available balance: {target.balance}</p>
          <p className="text-sm text-muted">This replaces the available balance. It does not change API key spending limits or outstanding holds.</p>
          <label className="block text-sm">New balance (USD)<Input name="newBalance" inputMode="decimal" defaultValue={String(target.balanceCredits / 1_000_000)} required disabled={saving} className="mt-1 font-mono" /></label>
          {balanceError && <p role="alert" className="text-sm text-danger">{balanceError}</p>}
          <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save balance'}</Button>
        </form>}
      </Modal>
    </div>
  );
}

export function PromoAdmin({ promos }: { promos: { id: string; code: string; type: string; value: number; uses: number; active: boolean }[] }) {
  const router = useRouter();
  const [error, setError] = useState("");
  return (
    <div className="space-y-3">
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <form className="grid gap-2 rounded-lg border border-border bg-card p-4 md:grid-cols-4" onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const result = await savePromoAction({ code: String(data.get("code") ?? ""), type: String(data.get("type") ?? ""), value: String(data.get("value") ?? ""), maxUses: String(data.get("maxUses") ?? ""), expiresAt: String(data.get("expiresAt") ?? "") });
        setError(result.ok ? "" : result.error);
        if (result.ok) router.refresh();
      }}>
        <Input name="code" placeholder="CODE" />
        <select name="type" className="h-10 rounded-lg border border-border bg-background/70 px-2 text-sm"><option value="fixed">Fixed USD</option><option value="percent">Percent on next top-up</option></select>
        <Input name="value" placeholder="5 or 10%" />
        <Input name="maxUses" placeholder="Max uses" />
        <Input name="expiresAt" type="date" />
        <Button type="submit">Save code</Button>
      </form>
      {promos.map((promo) => (
        <div key={promo.id} className="flex items-center justify-between rounded-lg border border-border bg-card p-4 text-sm">
          <span className="font-mono">{promo.code}</span>
          <span className="text-muted">{promo.type === "fixed" ? formatUsd(promo.value) : `${promo.value}%`} · used {promo.uses}</span>
          <Button variant="outline" size="sm" onClick={async () => { await setPromoActiveAction(promo.id, !promo.active); router.refresh(); }}>{promo.active ? "Disable" : "Enable"}</Button>
        </div>
      ))}
    </div>
  );
}

export function SettingsAdmin({ values }: { values: Record<keyof typeof SETTING_DEFAULTS, string> }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const fields = Object.keys(SETTING_DEFAULTS) as Array<keyof typeof SETTING_DEFAULTS>;
  return (
    <form className="grid max-w-xl gap-3" onSubmit={async (event) => {
      event.preventDefault();
      const data = new FormData(event.currentTarget);
      const input = Object.fromEntries(fields.map((key) => [key, String(data.get(key) ?? "")])) as Record<keyof typeof SETTING_DEFAULTS, string>;
      const result = await saveSettingsAction(input);
      setError(result.ok ? "" : result.error);
      if (result.ok) router.refresh();
    }}>
      {fields.map((key) => <label key={key} className="text-sm">{key}<Input name={key} defaultValue={values[key]} className="mt-1 font-mono" /></label>)}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
      <Button type="submit">Save settings</Button>
    </form>
  );
}
