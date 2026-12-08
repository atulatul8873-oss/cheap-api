import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";

export type ModelSaveInput = {
  id?: string;
  providerId: string;
  publicName: string;
  upstreamName: string;
  task: string;
  inputPricePerM: string;
  outputPricePerM: string;
  cacheReadPricePerM: string;
  cacheWritePricePerM: string;
  officialInputPricePerM: string;
  officialOutputPricePerM: string;
  officialCacheReadPricePerM?: string;
  officialCacheWritePricePerM?: string;
  enabled: boolean;
  fallbacks?: { providerId: string; upstreamName: string }[];
};

export type ModelSaveResult = { ok: true } | { ok: false; error: string; fields: Record<string, string> };

const PRICE_FIELDS = [
  ["input", "inputPricePerM", "What you charge"],
  ["output", "outputPricePerM", "What you charge for answers"],
  ["officialIn", "officialInputPricePerM", "What you pay"],
  ["officialOut", "officialOutputPricePerM", "What you pay for answers"],
] as const;

const OPTIONAL_PRICE_FIELDS = [
  ["cacheRead", "cacheReadPricePerM", "Cached read"],
  ["cacheWrite", "cacheWritePricePerM", "Cached write"],
  ["officialCacheRead", "officialCacheReadPricePerM", "Cached read, what you pay"],
  ["officialCacheWrite", "officialCacheWritePricePerM", "Cached write, what you pay"],
] as const;

/** Blank is zero. Accepts 0.5 and $0.50. Returns null when the text is not a price. */
export function parseUsdPrice(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return 0;
  let text = trimmed.replace(/usd/gi, "").replace(/\$/g, "").replace(/\s/g, "");
  if (!text) return null;
  if (text.includes(",") && !text.includes(".")) text = text.replace(",", ".");
  else text = text.replace(/,/g, "");
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const parsed = Number(text);
  if (!Number.isFinite(parsed) || parsed < 0) return null;
  return parsed;
}

/** Blank stays unset so billing can use the input price. Null means the text is not a price. */
export function parseOptionalUsdPrice(raw: string): number | null | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = parseUsdPrice(trimmed);
  if (parsed == null) return undefined;
  return parsed;
}

function invalid(fields: Record<string, string>): ModelSaveResult {
  const first = Object.values(fields)[0];
  return { ok: false, error: first || "Check the highlighted fields.", fields };
}

export async function saveModelRecord(input: ModelSaveInput): Promise<ModelSaveResult> {
  const fields: Record<string, string> = {};
  const publicName = input.publicName.trim();
  const upstreamName = input.upstreamName.trim();
  const providerId = input.providerId.trim();

  if (!providerId) fields.providerId = "Choose a site.";
  if (!publicName) fields.publicName = "Enter the model name.";
  else if (publicName.length > 120) fields.publicName = "Use a model name of 120 characters or fewer.";
  if (!upstreamName) fields.upstreamName = "Enter the model name the site expects.";
  else if (upstreamName.length > 160) fields.upstreamName = "Use a shorter model name.";

  const prices: Record<(typeof PRICE_FIELDS)[number][1], number> & Record<(typeof OPTIONAL_PRICE_FIELDS)[number][1], number | null> = {
    inputPricePerM: 0,
    outputPricePerM: 0,
    officialInputPricePerM: 0,
    officialOutputPricePerM: 0,
    cacheReadPricePerM: null,
    cacheWritePricePerM: null,
    officialCacheReadPricePerM: null,
    officialCacheWritePricePerM: null,
  };
  for (const [field, key, label] of PRICE_FIELDS) {
    const parsed = parseUsdPrice(input[key] ?? "");
    if (parsed == null) fields[field] = `${label} must be a number like 0.5 or $0.50.`;
    else prices[key] = parsed;
  }
  for (const [field, key, label] of OPTIONAL_PRICE_FIELDS) {
    const parsed = parseOptionalUsdPrice(input[key] ?? "");
    if (parsed === undefined) fields[field] = `${label} must be a number like 0.5 or $0.50.`;
    else prices[key] = parsed;
  }

  const providers = await prisma.provider.findMany({ select: { id: true } });
  const known = new Set(providers.map((provider) => provider.id));
  if (providers.length === 0) fields.providerId = "Add a site in Step 1 first.";
  else if (providerId && !known.has(providerId)) fields.providerId = "That site was removed. Choose another.";

  const fallbacks: { providerId: string; upstreamName: string }[] = [];
  for (const [index, row] of (input.fallbacks ?? []).entries()) {
    const fallbackProvider = row.providerId.trim();
    const fallbackUpstream = row.upstreamName.trim();
    if (!fallbackProvider && !fallbackUpstream) continue;
    if (!fallbackProvider) fields[`fallbackProvider.${index}`] = "Choose a backup site.";
    else if (!known.has(fallbackProvider)) fields[`fallbackProvider.${index}`] = "That backup site was removed.";
    if (!fallbackUpstream) fields[`fallbackUpstream.${index}`] = "Enter the backup model name.";
    else if (fallbackUpstream.length > 160) fields[`fallbackUpstream.${index}`] = "Use a shorter backup model name.";
    if (fallbackProvider && fallbackUpstream && known.has(fallbackProvider) && fallbackUpstream.length <= 160) {
      fallbacks.push({ providerId: fallbackProvider, upstreamName: fallbackUpstream });
    }
  }
  if (fallbacks.length > 5) fields.fallback = "Use at most 5 backups.";

  if (!fields.publicName && publicName) {
    const existing = await prisma.model.findUnique({ where: { publicName }, select: { id: true } });
    if (existing && existing.id !== input.id) fields.publicName = "You already have a model with this name.";
  }

  if (Object.keys(fields).length > 0) return invalid(fields);

  const data = {
    providerId,
    publicName,
    upstreamName,
    task: input.task === "embedding" ? "embedding" : "chat",
    ...prices,
    enabled: input.enabled,
  };

  try {
    // Not wrapped in a transaction: D1 does not support interactive transactions.
    // Model edits are admin-only and idempotent, so a retry repairs a partial save.
    const saved = input.id
      ? await prisma.model.update({ where: { id: input.id }, data })
      : await prisma.model.create({ data });
    await prisma.modelFallback.deleteMany({ where: { modelId: saved.id } });
    if (fallbacks.length > 0) {
      await prisma.modelFallback.createMany({
        data: fallbacks.map((row, index) => ({
          modelId: saved.id,
          providerId: row.providerId,
          upstreamName: row.upstreamName,
          priority: index + 1,
        })),
      });
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2002") return invalid({ publicName: "You already have a model with this name." });
      if (error.code === "P2003") return invalid({ providerId: "Choose a site that exists." });
      if (error.code === "P2025") return { ok: false, error: "That model was already removed.", fields: {} };
    }
    console.error("saveModelRecord failed", error instanceof Error ? error.message : error);
    return { ok: false, error: "Could not save that model.", fields: {} };
  }

  return { ok: true };
}
