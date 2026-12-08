import { prisma } from "@/lib/db";
import { sealedKeyFields } from "@/lib/provider-key-record";
import { isSealed } from "@/lib/secrets";
import { SafeUpstreamError, assertUpstreamBaseUrl } from "@/lib/upstream-url";

export type KeyView = { id: string; label: string; mask: string; fingerprint: string };
export type ProviderView = {
  id: string;
  name: string;
  kind: string;
  baseUrl: string;
  enabled: boolean;
  modelCount: number;
  keys: KeyView[];
};
export type ModelView = {
  freeForCustomers: boolean;
  id: string;
  providerId: string;
  publicName: string;
  upstreamName: string;
  task: string;
  input: number;
  output: number;
  cacheRead: number | null;
  cacheWrite: number | null;
  officialIn: number;
  officialOut: number;
  officialCacheRead: number | null;
  officialCacheWrite: number | null;
  enabled: boolean;
  fallbacks: { providerId: string; upstreamName: string }[];
};

export type CatalogResult = { ok: true; id?: string } | { ok: false; error: string };

function providerKind(kind: string) {
  if (kind === "anthropic" || kind === "gemini") return kind;
  return "openai";
}

async function uniqueSlug(name: string) {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 32) || "provider";
  let slug = base;
  for (let n = 2; n < 40; n += 1) {
    const existing = await prisma.provider.findUnique({ where: { slug } });
    if (!existing) return slug;
    slug = `${base}-${n}`.slice(0, 40);
  }
  return `${base}-${Date.now()}`.slice(0, 40);
}

/** Moves a legacy column into ProviderKey. The plaintext is sealed here and never returned. */
export async function migrateLegacyProviderSecrets() {
  const rows = await prisma.provider.findMany({ where: { NOT: { apiKey: "" } }, select: { id: true, apiKey: true } });
  for (const row of rows) {
    const data = isSealed(row.apiKey)
      ? { providerId: row.id, label: "key", apiKey: row.apiKey, mask: "", last4: "", fingerprint: "" }
      : { providerId: row.id, label: "key", ...sealedKeyFields(row.apiKey) };
    await prisma.providerKey.create({ data });
    await prisma.provider.update({ where: { id: row.id }, data: { apiKey: "" } });
  }
}

export async function loadCatalog(): Promise<{ providers: ProviderView[]; models: ModelView[] }> {
  await migrateLegacyProviderSecrets();
  const [providers, models] = await Promise.all([
    prisma.provider.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        kind: true,
        baseUrl: true,
        enabled: true,
        keys: { orderBy: { createdAt: "asc" }, select: { id: true, label: true, mask: true, fingerprint: true } },
        _count: { select: { models: true } },
      },
    }),
    prisma.model.findMany({
      orderBy: { publicName: "asc" },
      include: { fallbacks: { orderBy: { priority: "asc" }, select: { providerId: true, upstreamName: true } } },
    }),
  ]);
  return {
    providers: providers.map((provider) => ({
      id: provider.id,
      name: provider.name,
      kind: provider.kind,
      baseUrl: provider.baseUrl,
      enabled: provider.enabled,
      modelCount: provider._count.models,
      keys: provider.keys.map((key) => ({
        id: key.id,
        label: key.label,
        mask: key.mask || "Saved key",
        fingerprint: key.fingerprint,
      })),
    })),
    models: models.map((model) => ({
      id: model.id,
      providerId: model.providerId,
      publicName: model.publicName,
      upstreamName: model.upstreamName,
      task: model.task,
      input: model.inputPricePerM,
      output: model.outputPricePerM,
      cacheRead: model.cacheReadPricePerM,
      cacheWrite: model.cacheWritePricePerM,
      officialIn: model.officialInputPricePerM,
      officialOut: model.officialOutputPricePerM,
      officialCacheRead: model.officialCacheReadPricePerM,
      officialCacheWrite: model.officialCacheWritePricePerM,
      enabled: model.enabled,
      freeForCustomers: model.freeForCustomers,
      fallbacks: model.fallbacks,
    })),
  };
}

function plainUrlError(error: unknown): string {
  const message = error instanceof SafeUpstreamError ? error.message : "";
  if (message.includes("https.")) return "The address must start with https://.";
  if (message.includes("username")) return "Remove any username or password from the address.";
  if (message.includes("resolved")) return "We could not find that address. Check the spelling and try again.";
  if (message.includes("allowlist")) return "That site is not allowed yet.";
  return "Use the public https address of the site.";
}

async function checkedUrl(baseUrl: string): Promise<CatalogResult | null> {
  try {
    await assertUpstreamBaseUrl(baseUrl);
    return null;
  } catch (error) {
    return { ok: false, error: plainUrlError(error) };
  }
}

export async function saveProviderRecord(input: {
  id?: string;
  name: string;
  kind: string;
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}): Promise<CatalogResult> {
  const name = input.name.trim();
  const baseUrl = input.baseUrl.trim();
  if (!name) return { ok: false, error: "Enter a name for this site." };
  if (name.length > 80) return { ok: false, error: "Use a shorter name." };
  if (!baseUrl) return { ok: false, error: "Enter the site address. It looks like https://api.openai.com/v1." };
  const urlError = await checkedUrl(baseUrl);
  if (urlError) return urlError;
  const pasted = input.apiKey.trim();
  if (!input.id && !pasted) return { ok: false, error: "Paste the API key. It is hidden after you save." };
  let sealed: ReturnType<typeof sealedKeyFields> | null = null;
  if (pasted) {
    try {
      sealed = sealedKeyFields(pasted);
    } catch (error) {
      return { ok: false, error: error instanceof Error ? error.message : "Could not encrypt that key." };
    }
  }
  const kind = providerKind(input.kind);
  let id = input.id;
  try {
    if (input.id) {
      await prisma.provider.update({ where: { id: input.id }, data: { name, kind, baseUrl, enabled: input.enabled } });
      if (sealed) await prisma.providerKey.create({ data: { providerId: input.id, label: "key", ...sealed } });
    } else if (sealed) {
      const created = await prisma.provider.create({
        data: { name, slug: await uniqueSlug(name), kind, baseUrl, apiKey: "", enabled: input.enabled },
      });
      id = created.id;
      await prisma.providerKey.create({ data: { providerId: created.id, label: "key", ...sealed } });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("ENCRYPTION_KEY")) return { ok: false, error: message };
    return { ok: false, error: "Could not save this site. Check the name and address, then try again." };
  }
  return { ok: true, id };
}

export async function addProviderKeyRecord(providerId: string, apiKey: string): Promise<CatalogResult> {
  const pasted = apiKey.trim();
  if (pasted.length < 8) return { ok: false, error: "Paste the full key. It stays hidden after you save." };
  const provider = await prisma.provider.findUnique({ where: { id: providerId }, select: { id: true } });
  if (!provider) return { ok: false, error: "That site was removed." };
  try {
    await prisma.providerKey.create({ data: { providerId, label: "key", ...sealedKeyFields(pasted) } });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not save that key." };
  }
  return { ok: true };
}

export async function replaceProviderKeyRecord(keyId: string, apiKey: string): Promise<CatalogResult> {
  const pasted = apiKey.trim();
  if (pasted.length < 8) return { ok: false, error: "Paste the new key." };
  const existing = await prisma.providerKey.findUnique({ where: { id: keyId }, select: { id: true } });
  if (!existing) return { ok: false, error: "That key was already removed." };
  try {
    await prisma.providerKey.update({ where: { id: keyId }, data: sealedKeyFields(pasted) });
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : "Could not replace that key." };
  }
  return { ok: true };
}

export async function deleteProviderKeyRecord(keyId: string): Promise<CatalogResult> {
  await prisma.providerKey.delete({ where: { id: keyId } }).catch(() => undefined);
  return { ok: true };
}

export async function deleteProviderRecord(id: string): Promise<CatalogResult> {
  const [models, fallbacks] = await Promise.all([
    prisma.model.count({ where: { providerId: id } }),
    prisma.modelFallback.count({ where: { providerId: id } }),
  ]);
  if (models > 0 || fallbacks > 0) {
    const count = models + fallbacks;
    return { ok: false, error: `This site still has ${count} model${count === 1 ? "" : "s"}. Delete those models first.` };
  }
  try {
    await prisma.provider.delete({ where: { id } });
  } catch {
    return { ok: false, error: "Could not remove that site." };
  }
  return { ok: true };
}
