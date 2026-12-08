"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { applyTheme } from "@/components/shell";
import { changePasswordAction, deleteAccountAction, setThemeAction, updateProfileAction } from "@/server/account";

export function ProfilePanel({ name, email, theme }: { name: string; email: string; theme: string }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="space-y-3 p-5">
        <h2 className="font-medium">Name</h2>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          const result = await updateProfileAction(String(new FormData(event.currentTarget).get("name") ?? ""));
          show(result);
        }}>
          <Input name="name" defaultValue={name} />
          <p className="text-xs text-muted">{email}</p>
          <Button type="submit">Save name</Button>
        </form>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-medium">Password</h2>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const result = await changePasswordAction({ current: String(data.get("current") ?? ""), next: String(data.get("next") ?? "") });
          show(result);
        }}>
          <Input name="current" type="password" placeholder="Current password" />
          <Input name="next" type="password" placeholder="New password" />
          <Button type="submit" variant="outline">Change password</Button>
        </form>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-medium">Theme</h2>
        <div className="flex flex-wrap gap-2">
          {(["dark", "light", "system"] as const).map((value) => (
            <Button key={value} variant={theme === value ? "default" : "outline"} onClick={async () => { applyTheme(value); await setThemeAction(value); router.refresh(); }}>{value}</Button>
          ))}
        </div>
      </Card>
      <Card className="space-y-3 border-danger/40 p-5">
        <h2 className="font-medium">Delete account</h2>
        <p className="text-sm text-muted">This removes the balance, keys, and request history.</p>
        <form className="space-y-3" onSubmit={async (event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const result = await deleteAccountAction({ email: String(data.get("email") ?? ""), password: String(data.get("password") ?? "") });
          if (!result.ok) setError(result.error);
        }}>
          <Input name="email" placeholder="Type your email" />
          <Input name="password" type="password" placeholder="Password" />
          <Button type="submit" variant="danger">Delete account</Button>
        </form>
      </Card>
      {message ? <p className="text-sm text-success">{message}</p> : null}
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </div>
  );

  function show(result: { ok: boolean; error?: string }) {
    if (result.ok) { setMessage("Saved."); setError(""); router.refresh(); }
    else setError(result.error ?? "Could not save.");
  }

}
