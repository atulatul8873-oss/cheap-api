"use client";

import { useState } from "react";
import { Check, Code2, Download, Eye, ShieldCheck, X } from "lucide-react";
import type { Artifact } from "@/lib/artifacts";
import { fileSlug } from "@/lib/artifacts";
import { cn } from "@/lib/cn";

type Tab = "preview" | "code";

export function HtmlArtifact({ artifact, onClose }: { artifact: Artifact; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("preview");
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const copied = copiedCode === artifact.code;

  async function copy() {
    try {
      await navigator.clipboard.writeText(artifact.code);
    } catch {
      const area = document.createElement("textarea");
      area.value = artifact.code;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      document.execCommand("copy");
      area.remove();
    }
    setCopiedCode(artifact.code);
    window.setTimeout(() => setCopiedCode(value => value === artifact.code ? null : value), 1600);
  }

  function download() {
    const blob = new Blob([artifact.code], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${fileSlug(artifact.title)}.html`;
    link.click();
    URL.revokeObjectURL(url);
  }

  const lines = artifact.code.split("\n").length;

  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-l border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center rounded-md bg-accent/15 text-accent">
            <Code2 className="size-3.5" />
          </span>
          <span className="truncate text-[13px] font-medium tracking-tight">{artifact.title}</span>
        </div>
        <span className="ml-1 hidden shrink-0 font-mono text-[10px] text-muted sm:inline">{lines} lines</span>
        <div className="ml-auto flex items-center gap-1">
          <div className="mr-1 flex rounded-lg border border-border p-0.5">
            <button
              type="button"
              onClick={() => setTab("preview")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors",
                tab === "preview" ? "bg-foreground text-background" : "text-muted hover:text-foreground",
              )}
            >
              <Eye className="size-3" /> Preview
            </button>
            <button
              type="button"
              onClick={() => setTab("code")}
              className={cn(
                "flex items-center gap-1 rounded-md px-2 py-1 text-[11px] transition-colors",
                tab === "code" ? "bg-foreground text-background" : "text-muted hover:text-foreground",
              )}
            >
              <Code2 className="size-3" /> Code
            </button>
          </div>
          <IconButton label={copied ? "Copied" : "Copy HTML"} onClick={() => void copy()}>
            {copied ? <Check className="size-3.5 text-success" /> : <CopyGlyph />}
          </IconButton>
          <IconButton label="Download .html" onClick={download}>
            <Download className="size-3.5" />
          </IconButton>
          <IconButton label="Close preview" onClick={onClose}>
            <X className="size-3.5" />
          </IconButton>
        </div>
      </div>

      <div className="relative min-h-0 flex-1">
        {tab === "preview" ? (
          <div
            className="h-full w-full overflow-hidden p-3"
            style={{
              backgroundImage:
                "radial-gradient(circle at 1px 1px, color-mix(in srgb, var(--foreground) 12%, transparent) 1px, transparent 0)",
              backgroundSize: "16px 16px",
            }}
          >
            <div className="h-full overflow-hidden rounded-lg border border-border bg-white shadow-[0_24px_60px_-32px_rgba(0,0,0,0.75)]">
              <iframe
                key={artifact.code}
                title={artifact.title}
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
                srcDoc={artifact.code}
                className="h-full w-full"
                style={{ colorScheme: "light" }}
              />
            </div>
          </div>
        ) : (
          <pre className="h-full overflow-auto bg-background/50 p-4 font-mono text-[12px] leading-5 text-foreground/90">
            <code>{artifact.code}</code>
          </pre>
        )}
      </div>

      <div className="flex items-center gap-1.5 border-t border-border px-3 py-1.5 text-[10px] text-muted">
        <ShieldCheck className="size-3 text-success" />
        Runs sandboxed in this frame. It cannot read your session or this page.
      </div>
    </aside>
  );
}

function IconButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-md text-muted transition-colors hover:bg-foreground/5 hover:text-foreground focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
    >
      {children}
    </button>
  );
}

function CopyGlyph() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-3.5" aria-hidden="true">
      <rect x="9" y="9" width="11" height="11" rx="2" />
      <path d="M15 5H6a1 1 0 0 0-1 1v9" />
    </svg>
  );
}
