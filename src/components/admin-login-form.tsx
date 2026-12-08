"use client";

import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileField } from "@/components/turnstile-field";
import { adminLoginFormAction } from "@/server/auth";

export function AdminLoginForm({ siteKey }: { siteKey: string }) {
  const [state, formAction, pending] = useActionState(adminLoginFormAction, null);
  const [ready, setReady] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    if (state?.ok) window.location.replace(state.next);
  }, [state]);

  return (
    <form action={async (formData) => { setReady(false); setResetSignal((value) => value + 1); await formAction(formData); }} className="auth-panel mx-auto w-full max-w-sm rounded-lg border border-border p-6">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">Admin</p>
      <h1 className="mt-2 text-lg font-medium tracking-tight">Operator sign-in</h1>
      <p className="mt-1 text-sm text-muted">This session is separate from a customer login.</p>
      <label className="mt-5 block text-sm">Email<Input name="email" type="email" autoComplete="username" required className="mt-1" /></label>
      <label className="mt-3 block text-sm">Password<Input name="password" type="password" autoComplete="current-password" required className="mt-1" /></label>
      <label className="mt-3 block text-sm">Authenticator code <span className="text-muted">(if you turned it on)</span><Input name="totp" inputMode="numeric" autoComplete="one-time-code" className="mt-1 font-mono" /></label>
      <div className="mt-4"><TurnstileField siteKey={siteKey} onToken={(token) => setReady(Boolean(token))} resetSignal={resetSignal} /></div>
      {state && !state.ok ? <p className="mt-3 text-sm text-danger">{state.error}</p> : null}
      <Button type="submit" className="mt-4 w-full" disabled={pending || !ready || state?.ok}>{state?.ok ? "Opening panel…" : pending ? "Checking..." : "Enter the panel"}</Button>
    </form>
  );
}
