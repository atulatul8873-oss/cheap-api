"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { beginAdminTotpAction, confirmAdminTotpAction, disableAdminTotpAction } from "@/server/account";

export function AdminTotp({ enabled }: { enabled: boolean }) {
  const [secret, setSecret] = useState("");
  const [uri, setUri] = useState("");
  const [message, setMessage] = useState("");
  const [on, setOn] = useState(enabled);

  return (
    <section className="mt-8 max-w-xl rounded-lg border border-border p-4">
      <h2 className="font-medium">Authenticator</h2>
      <p className="mt-1 text-sm text-muted">Optional. When it is on, operator sign-in also asks for a 6-digit code.</p>
      {on ? <p className="mt-3 text-sm">Authenticator is on.</p> : null}
      {secret ? (
        <div className="mt-3 space-y-2 text-sm">
          <p className="break-all font-mono text-xs">{secret}</p>
          <p className="break-all text-xs text-muted">{uri}</p>
          <p className="text-muted">Add that secret to an authenticator app, then enter a code to turn it on.</p>
        </div>
      ) : null}
      <form className="mt-3 flex gap-2" onSubmit={async (event) => {
        event.preventDefault();
        const code = String(new FormData(event.currentTarget).get("code") ?? "");
        if (!on && !secret) {
          const result = await beginAdminTotpAction();
          if (!result.ok) { setMessage(result.error); return; }
          setSecret(result.secret);
          setUri(result.uri);
          setMessage("Secret created. Confirm it with a code.");
          return;
        }
        const result = on ? await disableAdminTotpAction(code) : await confirmAdminTotpAction(code);
        if (!result.ok) { setMessage(result.error); return; }
        setOn(!on);
        setSecret("");
        setMessage(on ? "Authenticator turned off." : "Authenticator turned on.");
      }}>
        {on || secret ? <Input name="code" inputMode="numeric" placeholder="123456" className="font-mono" /> : null}
        <Button type="submit" variant="outline">{on ? "Turn off" : secret ? "Confirm" : "Turn on"}</Button>
      </form>
      {message ? <p className="mt-2 text-sm text-muted">{message}</p> : null}
    </section>
  );
}
