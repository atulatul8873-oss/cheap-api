"use client";

import { useState } from "react";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { formatUsdCost } from "@/lib/format";

export function SpendChart({ series }: { series: Record<"7" | "14" | "30", { label: string; credits: number }[]> }) {
  const [range, setRange] = useState<"7" | "14" | "30">("14");
  const data = series[range];

  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <h2 className="font-medium">Daily spend</h2>
          <p className="text-xs text-muted">USD billed per day</p>
        </div>
        <div className="flex rounded-lg border border-border p-0.5">
          {(["7", "14", "30"] as const).map((value) => (
            <button key={value} className={`rounded-md px-2 py-1 text-xs ${range === value ? "bg-foreground text-background" : "text-muted"}`} onClick={() => setRange(value)}>
              {value}d
            </button>
          ))}
        </div>
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data}>
            <defs>
              <linearGradient id="spendFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--foreground)" stopOpacity={0.16} />
                <stop offset="100%" stopColor="var(--foreground)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <Tooltip
              cursor={false}
              contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--foreground)" }}
              labelStyle={{ color: "var(--muted)" }}
              formatter={(value) => [formatUsdCost(Number(value ?? 0)), "Spend"]}
            />
            <Area type="linear" dataKey="credits" stroke="var(--foreground)" fill="url(#spendFill)" strokeWidth={1.5} dot={false} isAnimationActive={false} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
