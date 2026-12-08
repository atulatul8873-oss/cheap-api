/** Usual price the site charges, in USD per 1 million tokens. Blank when we do not know it. */
const KNOWN_YOU_PAY: Record<string, number> = {
  "gpt-4o": 2.5,
  "gpt-4o-mini": 0.15,
  "gpt-4.1": 2,
  "gpt-4.1-mini": 0.4,
  "gpt-4.1-nano": 0.1,
  "o3-mini": 1.1,
  "o4-mini": 1.1,
  "claude-3-5-haiku-20241022": 0.8,
  "claude-3-5-haiku-latest": 0.8,
  "claude-haiku-4-5": 1,
  "claude-sonnet-4-5": 3,
  "deepseek-chat": 0.27,
  "deepseek-reasoner": 0.55,
};

export function knownYouPay(modelId: string): number | null {
  const id = modelId.trim().toLowerCase();
  if (!id) return null;
  if (id in KNOWN_YOU_PAY) return KNOWN_YOU_PAY[id];
  const keys = Object.keys(KNOWN_YOU_PAY).sort((a, b) => b.length - a.length);
  for (const key of keys) {
    if (id.startsWith(`${key}-`) || id.startsWith(`${key}:`)) return KNOWN_YOU_PAY[key];
  }
  return null;
}

/** What the customer pays when you keep `savePercent` of the discount. 90 means the customer pays 10%. */
export function suggestCustomerPay(youPay: number, savePercent: number): number {
  const save = Math.min(100, Math.max(0, savePercent));
  const value = youPay * (1 - save / 100);
  return Math.round(value * 1_000_000) / 1_000_000;
}

export function priceText(value: number): string {
  if (!Number.isFinite(value)) return "";
  return String(Math.round(value * 1_000_000) / 1_000_000);
}

/**
 * Compare a new model list with the previous fetch and the models already for sale.
 * Does not read or write the database. The first fetch has no "new" badges.
 */
export function mergeFetchedModels(input: { previous: string[] | null; fetched: string[]; selling: string[] }) {
  const fetchedSet = new Set(input.fetched);
  const previous = input.previous ? new Set(input.previous) : null;
  const fresh = previous ? input.fetched.filter((id) => !previous.has(id)) : [];
  const missing = [...new Set(input.selling.filter((id) => id && !fetchedSet.has(id)))];
  return { fresh, missing };
}
