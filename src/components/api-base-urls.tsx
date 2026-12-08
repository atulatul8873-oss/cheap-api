"use client";

import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";

const subscribe = () => () => {};
const browserOrigin = () => window.location.origin;

export function ApiBaseUrls({ fallbackOrigin }: { fallbackOrigin: string }) {
  const origin = useSyncExternalStore(subscribe, browserOrigin, () => fallbackOrigin);
  const [copied, setCopied] = useState("");
  const [error, setError] = useState("");
  const urls = [
    { label: "Site base URL", value: origin },
    { label: "API base URL (/v1)", value: `${origin}/v1` },
  ];

  async function copy(value: string) {
    setError("");
    setCopied("");
    try { await navigator.clipboard.writeText(value); setCopied(value); }
    catch { setError("Clipboard unavailable. Select the URL and copy it manually."); }
  }

  return <section aria-labelledby="api-base-url-heading" className="mb-5 space-y-3 rounded-lg border border-border bg-card p-4">
    <h2 id="api-base-url-heading" className="font-medium">Base URLs</h2>
    <p className="text-sm text-muted">Use the /v1 address for most OpenAI-compatible clients.</p>
    {urls.map(({label,value}) => <div key={label}>
      <p className="mb-1 text-sm text-muted">{label}</p>
      <div className="flex flex-wrap items-center gap-2">
        <code className="min-w-0 break-all rounded-md border border-border bg-background px-3 py-2 text-xs">{value}</code>
        <Button type="button" variant="outline" size="sm" aria-label={`Copy ${label}`} onClick={() => void copy(value)}>{copied === value ? "Copied" : "Copy"}</Button>
      </div>
    </div>)}
    {error && <p role="status" className="text-sm text-muted">{error}</p>}
  </section>;
}
