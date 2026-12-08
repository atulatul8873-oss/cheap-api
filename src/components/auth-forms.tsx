"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RecaptchaField } from "@/components/recaptcha-field";
import { loginFormAction, signupAction } from "@/server/auth";

export function LoginForm({ banned, siteKey }: { banned: boolean; siteKey: string }) {
  const params = useSearchParams();
  const [state, formAction, pending] = useActionState(loginFormAction, null);
  const [ready, setReady] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const error = state && !state.ok ? state.error : banned ? "This account is disabled. Contact support." : "";
  useEffect(() => {
    if (state?.ok) window.location.replace(state.next);
  }, [state]);

  return (
    <Card className="auth-panel mx-auto w-full max-w-sm p-6">
      <h1 className="text-lg font-medium tracking-tight">Log in</h1>
      <p className="mt-1 text-sm text-muted">Use the email and password for your Apiproton account.</p>
      <form action={async (formData) => { setReady(false); setResetSignal((value) => value + 1); await formAction(formData); }} className="mt-5 space-y-3">
        <input type="hidden" name="next" value={params.get("next") ?? ""} />
        <label className="block text-sm">Email<Input name="email" type="email" autoComplete="email" required className="mt-1" /></label>
        <label className="block text-sm">Password<Input name="password" type="password" autoComplete="current-password" required className="mt-1" /></label>
        <RecaptchaField siteKey={siteKey} onToken={(token) => setReady(Boolean(token))} resetSignal={resetSignal} />
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending || !ready || state?.ok}>{state?.ok ? "Opening account…" : pending ? "Checking..." : "Log in"}</Button>
      </form>
      <p className="mt-4 text-sm text-muted">New here? <Link className="text-foreground" href="/signup">Create an account</Link></p>
      <p className="mt-2 text-sm text-muted"><Link href="/forgot">Forgot password</Link></p>
    </Card>
  );
}

export function SignupForm({ siteKey }: { siteKey: string }) {
  const router = useRouter();
  const params = useSearchParams();
  const [error, setError] = useState("");
  const [issued, setIssued] = useState("");
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(false);
  const [resetSignal, setResetSignal] = useState(0);
  const [ref, setRef] = useState(params.get("ref") ?? "");
  useEffect(() => {
    if (ref) return;
    const saved = readCookie("cheap_ref");
    if (saved) queueMicrotask(() => setRef(saved));
  }, [ref]);

  return (
    <Card className="auth-panel mx-auto w-full max-w-sm p-6">
      <h1 className="text-lg font-medium tracking-tight">Create your account</h1>
      <p className="mt-1 text-sm text-muted">The API key is shown once, here.</p>
      {issued ? (
        <div className="mt-5 space-y-3 text-sm">
          <p>Check your inbox and open the confirmation link before you sign in.</p>
          <p className="break-all rounded-lg border border-border p-3 font-mono text-xs">{issued}</p>
          <p className="text-muted">Copy the key now. It is not shown again.</p>
          <Link className="text-foreground" href="/login">Go to log in</Link>
        </div>
      ) : null}
      {issued ? null : (
      <>
      <form
        className="mt-5 space-y-3"
        method="post"
        action="/signup"
        onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPending(true);
          const result = await signupAction({
            name: String(data.get("name") ?? ""),
            email: String(data.get("email") ?? ""),
            password: String(data.get("password") ?? ""),
            ref,
            turnstileToken: String(data.get("g-recaptcha-response") ?? ""),
          });
          setPending(false);
          if (!result.ok) {
            setError(result.error);
            setReady(false);
            setResetSignal((value) => value + 1);
            return;
          }
          sessionStorage.setItem("cheap_last_key", result.apiKey);
          if (result.needsVerification) {
            setIssued(result.apiKey);
            return;
          }
          router.push("/overview?welcome=1");
          router.refresh();
        }}
      >
        <label className="block text-sm">Name<Input name="name" required className="mt-1" /></label>
        <label className="block text-sm">Email<Input name="email" type="email" autoComplete="email" required className="mt-1" /></label>
        <label className="block text-sm">Password<Input name="password" type="password" autoComplete="new-password" minLength={8} required className="mt-1" /></label>
        <RecaptchaField siteKey={siteKey} onToken={(token) => setReady(Boolean(token))} resetSignal={resetSignal} />
        {ref ? <p className="text-xs text-muted">Referral code: {ref}</p> : null}
        {error ? <p className="text-sm text-danger">{error}</p> : null}
        <Button type="submit" className="w-full" disabled={pending || !ready}>{pending ? "Creating..." : "Create account"}</Button>
      </form>
      <p className="mt-4 text-sm text-muted">Already registered? <Link className="text-foreground" href="/login">Log in</Link></p>
      </>
      )}
    </Card>
  );
}

function readCookie(name: string) {
  const match = document.cookie.split("; ").find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split("=").slice(1).join("=")) : "";
}
