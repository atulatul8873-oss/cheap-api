import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("rounded-lg border border-border bg-card", className)} {...props} />;
}

export function Badge({ className, tone = "neutral", ...props }: HTMLAttributes<HTMLSpanElement> & { tone?: "neutral" | "good" | "warn" | "bad" | "accent" }) {
  const tones = {
    neutral: "bg-foreground/5 text-muted",
    good: "bg-success/10 text-success",
    warn: "bg-warning/10 text-warning",
    bad: "bg-danger/10 text-danger",
    accent: "bg-foreground/5 text-foreground",
  };
  return <span className={cn("inline-flex h-5 items-center rounded-md px-1.5 text-xs font-medium", tones[tone], className)} {...props} />;
}
