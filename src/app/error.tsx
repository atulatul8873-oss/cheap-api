"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(JSON.stringify({ time: new Date().toISOString(), level: "error", message: "page-error", digest: error.digest ?? null }));
  }, [error]);
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6">
      <p className="text-xs uppercase tracking-[0.16em] text-muted">500</p>
      <h1 className="mt-2 text-lg font-medium tracking-tight">Something went wrong</h1>
      <p className="mt-2 text-sm text-muted">The page could not load. Try again, or share the reference with support if the problem continues.</p>
      {error.digest && <p className="mt-2 font-mono text-xs text-muted">Reference: {error.digest}</p>}
      <button type="button" className="mt-6 inline-flex h-8 w-fit items-center rounded-lg bg-foreground px-3 text-sm font-medium text-background" onClick={() => reset()}>Try again</button>
    </main>
  );
}
