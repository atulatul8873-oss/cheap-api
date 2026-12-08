"use client";
import { useState } from 'react';
import { changePasswordAction } from '@/server/account';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function TemporaryPasswordForm() {
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  return <form className="space-y-4 rounded-lg border border-border p-5" onSubmit={async e=>{
    e.preventDefault(); if(busy)return;
    const data=new FormData(e.currentTarget);
    const current=String(data.get('current')??''), next=String(data.get('next')??'');
    if(next!==data.get('confirm')){setError('The new passwords do not match.');return;}
    setBusy(true);setError('');
    try {const r=await changePasswordAction({current,next});if(r.ok)window.location.replace('/login');else setError(r.error);}
    catch{setError('Could not confirm the change. Try signing in again.');}
    finally{setBusy(false);}
  }}>
    <h1 className="text-lg font-semibold">Choose a new password</h1>
    <p className="text-sm text-muted">Your administrator set a temporary password. Replace it before using your account.</p>
    <label className="block text-sm">Temporary password<Input className="mt-1" type="password" name="current" autoComplete="current-password" required /></label>
    <label className="block text-sm">New password<Input className="mt-1" type="password" name="next" autoComplete="new-password" minLength={12} maxLength={72} required /></label>
    <label className="block text-sm">Confirm new password<Input className="mt-1" type="password" name="confirm" autoComplete="new-password" required /></label>
    {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    <Button disabled={busy} type="submit">{busy?'Saving…':'Save and sign in again'}</Button>
  </form>;
}
