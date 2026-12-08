"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { createKeyAction, deleteKeyAction, revokeKeyAction, updateKeyAction } from "@/server/keys";

export type KeyRow = {
  id: string;
  name: string;
  masked: string;
  status: string;
  spent: string;
  limit: string;
  expires: string;
  lastUsed: string;
  spendLimit: string;
  expiresAt: string;
  allowedModels: string[];
};

export function KeysManager({ keys, models }: { keys: KeyRow[]; models: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<KeyRow | null>(null);
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [copyStatus, setCopyStatus] = useState("");

  async function copyKey() {
    if (!secret) return;
    try { await navigator.clipboard.writeText(secret); setCopyStatus("Copied"); }
    catch { setCopyStatus("Clipboard unavailable. Allow clipboard access and try again before clicking Done."); }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted">One key is created when you sign up. The full secret is shown only once.</p>
        <Button disabled={Boolean(secret)} onClick={() => { setError(""); setOpen(true); }}>Create key</Button>
      </div>
      {secret && <section aria-labelledby="new-key-heading" className="space-y-3 rounded-lg border border-border bg-card p-4">
        <h2 id="new-key-heading" className="font-medium">API key created</h2>
        <p className="text-sm text-muted">Click the masked key to copy the full value. Copy it before clicking Done or leaving the page.</p>
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" aria-label="Copy full API key" title="Copy full API key" onClick={() => void copyKey()}>
            <span className="font-mono">{secret.slice(0, 11)}…{secret.slice(-4)}</span>
            {copyStatus === "Copied" ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
          </Button>
          <Button type="button" variant="ghost" onClick={() => { setSecret(null); setCopyStatus(""); router.refresh(); }}>Done</Button>
        </div>
        <p role="status" className="text-sm text-muted">{copyStatus}</p>
      </section>}
      <div className="overflow-x-auto rounded-lg border border-border">
        <table className="data-table min-w-[860px]">
          <thead>
            <tr>
              {["Name", "Status", "Spent", "Limit", "Expires", "Last used", ""].map((heading) => (
                <th key={heading}>{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 ? (
              <tr><td className="px-4 py-8 text-muted" colSpan={7}>No keys yet.</td></tr>
            ) : keys.map((key) => (
              <tr key={key.id}>
                <td>
                  <div className="font-medium">{key.name}</div>
                  <div className="font-mono text-xs text-muted">{key.masked}</div>
                </td>
                <td><Badge tone={key.status === "Active" ? "good" : key.status === "Revoked" ? "neutral" : "warn"}>{key.status}</Badge></td>
                <td className="font-mono text-xs">{key.spent}</td>
                <td className="font-mono text-xs">{key.limit}</td>
                <td className="text-xs text-muted">{key.expires}</td>
                <td className="text-xs text-muted">{key.lastUsed}</td>
                <td>
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => { setError(""); setEditing(key); }}>Edit</Button>
                    {key.status !== "Revoked" ? <Button variant="ghost" size="sm" onClick={() => run(() => revokeKeyAction(key.id))}>Revoke</Button> : null}
                    <Button variant="ghost" size="sm" onClick={() => run(() => deleteKeyAction(key.id))}>Delete</Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Modal open={open} onOpenChange={setOpen} title="Create an API key">
        <KeyForm
          models={models}
          error={error}
          submitLabel="Create key"
          onSubmit={async (values) => {
            const result = await createKeyAction(values);
            if (!result.ok) { setError(result.error); return; }
            setCopyStatus("");
            setSecret(result.apiKey);
            setOpen(false);
          }}
        />
      </Modal>
      <Modal open={Boolean(editing)} onOpenChange={(next) => { if (!next) setEditing(null); }} title="Edit key">
        {editing ? (
          <KeyForm
            models={models}
            error={error}
            initial={editing}
            submitLabel="Save"
            onSubmit={async (values) => {
              const result = await updateKeyAction({ id: editing.id, ...values });
              if (!result.ok) { setError(result.error); return; }
              setEditing(null);
              router.refresh();
            }}
          />
        ) : null}
      </Modal>
    </div>
  );

  async function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    const result = await action();
    if (!result.ok && result.error) setError(result.error);
    router.refresh();
  }
}

function KeyForm({
  models,
  error,
  initial,
  submitLabel,
  onSubmit,
}: {
  models: string[];
  error: string;
  initial?: KeyRow;
  submitLabel: string;
  onSubmit: (values: { name: string; spendLimit: string; expiresAt: string; allowedModels: string[] }) => Promise<void>;
}) {
  const [pending, setPending] = useState(false);
  const [allowed, setAllowed] = useState<string[]>(initial?.allowedModels ?? []);
  const [submitError, setSubmitError] = useState("");

  return (
    <form
      className="space-y-3"
      onSubmit={async (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setPending(true);
        setSubmitError("");
        try { await onSubmit({
          name: String(data.get("name") ?? ""),
          spendLimit: String(data.get("spendLimit") ?? ""),
          expiresAt: String(data.get("expiresAt") ?? ""),
          allowedModels: allowed,
        }); } catch { setSubmitError("The request could not be confirmed. Refresh your key list before trying again."); }
        finally { setPending(false); }
      }}
    >
      <label className="block text-sm">Name<Input name="name" defaultValue={initial?.name ?? ""} required className="mt-1" /></label>
      <label className="block text-sm">Spend limit in USD<Input name="spendLimit" defaultValue={initial?.spendLimit ?? ""} placeholder="No limit" className="mt-1 font-mono" /></label>
      <label className="block text-sm">Expires<Input name="expiresAt" type="datetime-local" defaultValue={initial?.expiresAt ?? ""} className="mt-1" /></label>
      {initial && <fieldset>
        <legend className="text-sm">Allowed models</legend>
        <p className="mb-2 text-xs text-muted">Leave all unchecked to allow every model.</p>
        <div className="grid max-h-40 grid-cols-1 gap-1 overflow-auto sm:grid-cols-2">
          {models.map((model) => (
            <label key={model} className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={allowed.includes(model)}
                onChange={(event) => setAllowed((current) => event.target.checked ? [...current, model] : current.filter((item) => item !== model))}
              />
              {model}
            </label>
          ))}
        </div>
      </fieldset>}
      {submitError || error ? <p role="alert" className="text-sm text-danger">{submitError || error}</p> : null}
      <Button type="submit" disabled={pending}>{pending ? "Saving..." : submitLabel}</Button>
    </form>
  );
}
