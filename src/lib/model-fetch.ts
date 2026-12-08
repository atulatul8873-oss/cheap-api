import { prisma } from "@/lib/db";
import { mergeFetchedModels } from "@/lib/model-prices";
import { modelListEntry, probeSavedProvider } from "@/lib/proxy/probe";

export { knownYouPay, mergeFetchedModels, priceText, suggestCustomerPay } from "@/lib/model-prices";

export async function fetchSiteModels(providerId: string) {
  const selling = await prisma.model.findMany({ where: { providerId }, select: { upstreamName: true } });
  const result = await probeSavedProvider(providerId, true);
  if (!result.ok) return result;
  const entry = modelListEntry(providerId);
  const merged = mergeFetchedModels({
    previous: entry?.previous ?? null,
    fetched: result.models,
    selling: selling.map((row) => row.upstreamName),
  });
  return {
    ok: true as const,
    models: result.models,
    fresh: merged.fresh,
    missing: merged.missing,
    fetchedAt: entry?.fetchedAt ?? new Date().toISOString(),
  };
}
