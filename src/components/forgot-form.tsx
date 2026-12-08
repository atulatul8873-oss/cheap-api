"use client";

import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TurnstileField } from "@/components/turnstile-field";
import { requestResetAction } from "@/server/account";

export function ForgotForm({ siteKey }: { siteKey: string }) {
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [pending, setPending] = useState(false);
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-lg font-medium tracking-tight">Reset password</h1>
      <p className="mt-1 text-sm text-muted">If the address has an account, we send a one-hour link.</p>
      {sent ? <p className="mt-5 text-sm">Check your inbox. The message only arrives when that address is registered.</p> : (
        <form className="mt-5 space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPending(true);
          const result = await requestResetAction(String(data.get("email") ?? ""), String(data.get("cf-turnstile-response") ?? ""));
          setPending(false);
          if (!result.ok) { setError(result.error); return; }
          setSent(true);
        }}>
          <Input name="email" type="email" required placeholder="Email" />
          <TurnstileField siteKey={siteKey} onToken={(token) => setReady(Boolean(token))} />
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={pending || !ready}>{pending ? "Sending..." : "Send reset link"}</Button>
        </form>
      )}
      <p className="mt-4 text-sm text-muted"><Link href="/login">Back to log in</Link></p>
    </main>
  );
}
