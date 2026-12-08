export type Usage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
};

export type TokenPrices = {
  inputPricePerM: number;
  outputPricePerM: number;
  /** Null means cached reads use the input price. */
  cacheReadPricePerM: number | null;
  /** Null means cache writes use the input price. */
  cacheWritePricePerM: number | null;
};

/** A blank cache price uses the normal input price. Zero is a real price. */
export function cacheRate(price: number | null | undefined, inputPricePerM: number): number {
  if (price == null || !Number.isFinite(price)) return inputPricePerM;
  return price;
}

export const EMPTY_USAGE: Usage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

function num(value: unknown): number {
  const n = typeof value === "number" ? value : Number(value ?? 0);
  if (!Number.isFinite(n) || n <= 0) return 0;
  return Math.round(n);
}

/** Cost in micro-dollars. A $2 / 1M price on one token is 2 micro-dollars. */
export function microsForUsage(usage: Usage, prices: TokenPrices): number {
  const raw =
    usage.inputTokens * prices.inputPricePerM +
    usage.outputTokens * prices.outputPricePerM +
    usage.cacheReadTokens * cacheRate(prices.cacheReadPricePerM, prices.inputPricePerM) +
    usage.cacheWriteTokens * cacheRate(prices.cacheWritePricePerM, prices.inputPricePerM);
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.round(raw);
}

export function usageFromOpenAI(usage: {
  prompt_tokens?: number;
  completion_tokens?: number;
  prompt_tokens_details?: { cached_tokens?: number };
} | null | undefined): Usage {
  const prompt = num(usage?.prompt_tokens);
  const cached = Math.min(prompt, num(usage?.prompt_tokens_details?.cached_tokens));
  return {
    inputTokens: prompt - cached,
    outputTokens: num(usage?.completion_tokens),
    cacheReadTokens: cached,
    cacheWriteTokens: 0,
  };
}

export function usageFromAnthropic(usage: {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
} | null | undefined): Usage {
  return {
    inputTokens: num(usage?.input_tokens),
    outputTokens: num(usage?.output_tokens),
    cacheReadTokens: num(usage?.cache_read_input_tokens),
    cacheWriteTokens: num(usage?.cache_creation_input_tokens),
  };
}

type UsageRecord = Record<string, unknown> & {
  input_tokens_details?: { cached_tokens?: number };
};

export function usageFromPayload(payload: unknown): Usage | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  if (record.usageMetadata && typeof record.usageMetadata === "object") {
    const meta = record.usageMetadata as Record<string, unknown>;
    const prompt = num(meta.promptTokenCount);
    const cached = Math.min(prompt, num(meta.cachedContentTokenCount));
    return {
      inputTokens: prompt - cached,
      outputTokens: num(meta.candidatesTokenCount),
      cacheReadTokens: cached,
      cacheWriteTokens: 0,
    };
  }
  const nested = record.message;
  const usage =
    (record.usage as UsageRecord | undefined) ??
    (nested && typeof nested === "object" ? ((nested as Record<string, unknown>).usage as UsageRecord | undefined) : undefined);
  if (!usage || typeof usage !== "object") return null;
  if ("prompt_tokens" in usage || "completion_tokens" in usage) {
    return usageFromOpenAI(usage as { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } });
  }
  if ("input_tokens" in usage || "output_tokens" in usage || "cache_read_input_tokens" in usage) {
    if (usage.input_tokens_details) {
      const input = num(usage.input_tokens);
      const cached = Math.min(input, num(usage.input_tokens_details.cached_tokens));
      return {
        inputTokens: input - cached,
        outputTokens: num(usage.output_tokens),
        cacheReadTokens: cached,
        cacheWriteTokens: 0,
      };
    }
    return usageFromAnthropic(usage as { input_tokens?: number; output_tokens?: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number });
  }
  return null;
}

/** True only when the provider supplies explicit token totals, including legitimate zeroes. */
export function hasCompleteUsage(payload: unknown, requireOutput = true): boolean {
  if (!payload || typeof payload !== "object") return false;
  const r = payload as Record<string, unknown>;
  const valid = (x: unknown) => typeof x === "number" && Number.isSafeInteger(x) && x >= 0;
  if (r.usageMetadata && typeof r.usageMetadata === "object") {
    const u = r.usageMetadata as Record<string, unknown>;
    return valid(u.promptTokenCount) && (!requireOutput || valid(u.candidatesTokenCount));
  }
  const u = r.usage;
  if (!u || typeof u !== "object") return false;
  const v = u as Record<string, unknown>;
  if ("prompt_tokens" in v) return valid(v.prompt_tokens) && (!requireOutput || valid(v.completion_tokens));
  return valid(v.input_tokens) && (!requireOutput || valid(v.output_tokens));
}

export function mergeUsage(current: Usage | null, next: Usage | null): Usage | null {
  if (!next) return current;
  if (!current) return next;
  return {
    inputTokens: next.inputTokens || current.inputTokens,
    outputTokens: next.outputTokens || current.outputTokens,
    cacheReadTokens: next.cacheReadTokens || current.cacheReadTokens,
    cacheWriteTokens: next.cacheWriteTokens || current.cacheWriteTokens,
  };
}

export function runwayLabel(balanceCredits: number, dailyCosts: number[]): string {
  const window = dailyCosts.slice(-7);
  const spent = window.reduce((sum, value) => sum + value, 0);
  const activeDays = window.filter((value) => value > 0).length;
  if (spent <= 0 || activeDays === 0) return "No recent spend yet";
  const days = Math.max(0, Math.round(balanceCredits / (spent / activeDays)));
  if (days > 3650) return "Lasts years at the current spend";
  if (days === 0) return "Lasts under a day at the current spend";
  return `Lasts about ${days} day${days === 1 ? "" : "s"} at the current spend`;
}

export function discountPercent(ourPrice: number, officialPrice: number): number {
  if (officialPrice <= 0 || ourPrice >= officialPrice) return 0;
  return Math.round((1 - ourPrice / officialPrice) * 100);
}

export function estimateTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return Math.max(1, Math.ceil(trimmed.length / 4));
}
