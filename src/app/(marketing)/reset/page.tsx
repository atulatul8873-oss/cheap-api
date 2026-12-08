"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { resetPasswordAction } from "@/server/account";

function ResetForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  return (
    <main className="mx-auto max-w-sm px-4 py-16">
      <h1 className="text-lg font-medium tracking-tight">Choose a new password</h1>
      {done ? <p className="mt-5 text-sm">Password updated. <Link href="/login">Log in</Link></p> : (
        <form className="mt-5 space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setPending(true);
          const result = await resetPasswordAction(token, String(data.get("password") ?? ""));
          setPending(false);
          if (!result.ok) { setError(result.error); return; }
          setDone(true);
        }}>
          <Input name="password" type="password" minLength={8} required placeholder="New password" />
          {error ? <p className="text-sm text-danger">{error}</p> : null}
          <Button type="submit" className="w-full" disabled={pending}>{pending ? "Saving..." : "Save password"}</Button>
        </form>
      )}
    </main>
  );
}

export default function ResetPage() {
  return <Suspense><ResetForm /></Suspense>;
}
