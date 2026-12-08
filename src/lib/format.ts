import { microsToUsd } from "@/lib/money";

/** Balances, top-ups, and other dollar amounts. Always two decimal places. */
export function formatUsd(micros: number): string {
  return microsToUsd(micros).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** Request costs and other amounts that can be a fraction of a cent. */
export function formatUsdCost(micros: number): string {
  const usd = microsToUsd(micros);
  if (!Number.isFinite(usd) || usd === 0) return "$0.00";
  const abs = Math.abs(usd);
  if (abs >= 0.01) {
    return usd.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const sign = usd < 0 ? "-" : "";
  return `${sign}$${abs.toFixed(6).replace(/0+$/, "")}`;
}

/** Model price in USD per 1M tokens. */
export function formatUsdRate(usd: number): string {
  if (!Number.isFinite(usd) || usd === 0) return "$0";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 1) return `$${usd.toFixed(3)}`;
  return `$${usd.toFixed(2)}`;
}

export function usdInput(micros: number): string {
  const text = microsToUsd(micros).toFixed(6).replace(/0+$/, "").replace(/\.$/, "");
  return text || "0";
}

export function maskKey(prefix: string, last4: string): string {
  return `${prefix}…${last4}`;
}

export function maskSecret(value: string): string {
  if (!value) return "Not set";
  if (value.length < 8) return "Set";
  return `${value.slice(0, 4)}…${value.slice(-4)}`;
}

export function formatWhen(date: Date | string | null | undefined): string {
  if (!date) return "Never";
  const value = typeof date === "string" ? new Date(date) : date;
  return value.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}
