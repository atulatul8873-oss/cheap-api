"use client";

import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Card } from "@/components/ui/card";

export function WelcomeKey() {
  const [key, setKey] = useState<string | null>(null);
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const saved = sessionStorage.getItem("cheap_last_key");
    if (params.get("welcome") === "1" && saved) queueMicrotask(() => setKey(saved));
  }, []);
  if (!key) return null;
  return (
    <Card className="p-4">
      <p className="font-medium">Save your default API key</p>
      <p className="mt-1 text-sm text-muted">This is the only time the full key is shown. It is also kept in this browser for this tab until you close it.</p>
      <pre className="mt-3 overflow-x-auto rounded-lg bg-background/80 p-3 font-mono text-sm">{key}</pre>
      <div className="mt-3"><CopyButton value={key} /></div>
    </Card>
  );
}

export function RefCapture() {
  useEffect(() => {
    const ref = new URLSearchParams(window.location.search).get("ref");
    if (ref) document.cookie = `cheap_ref=${encodeURIComponent(ref)}; Max-Age=2592000; Path=/; SameSite=Lax`;
  }, []);
  return null;
}
