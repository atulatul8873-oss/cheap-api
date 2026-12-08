import { prisma } from "@/lib/db";
import { log } from "@/lib/log";
import { takeProviderKey } from "@/lib/provider-keys";
import { redactSecrets } from "@/lib/secrets";
import { SafeUpstreamError, assertUpstreamBaseUrl, upstreamRequestUrl } from "@/lib/upstream-url";

export type ProbeResult = { ok: true; models: string[] } | { ok: false; error: string };

const MODEL_CAP = 8000;

export type ModelListEntry = { models: string[]; previous: string[] | null; fetchedAt: string };

const listCache = new Map<string, ModelListEntry>();

export function rememberModelList(providerId: string, models: string[]) {
  const existing = listCache.get(providerId);
  listCache.set(providerId, {
    models,
    previous: existing?.models ?? null,
    fetchedAt: new Date().toISOString(),
  });
}

export function cachedModelList(providerId: string): string[] | null {
  return listCache.get(providerId)?.models ?? null;
}

export function modelListEntry(providerId: string): ModelListEntry | null {
  return listCache.get(providerId) ?? null;
}

function pageModels(payload: unknown): { ids: string[]; cursor: string | null } {
  if (Array.isArray(payload)) return { ids: idsFrom(payload), cursor: null };
  if (!payload || typeof payload !== "object") return { ids: [], cursor: null };
  const record = payload as { data?: unknown; models?: unknown; has_more?: unknown; last_id?: unknown };
  const rows = Array.isArray(record.data) ? record.data : Array.isArray(record.models) ? record.models : [];
  const cursor = record.has_more === true && typeof record.last_id === "string" && record.last_id ? record.last_id : null;
  return { ids: idsFrom(rows), cursor };
}

function idsFrom(rows: unknown[]): string[] {
  const names: string[] = [];
  for (const row of rows) {
    if (!row || typeof row !== "object") continue;
    const item = row as { id?: unknown; name?: unknown };
    const raw = typeof item.id === "string" ? item.id : typeof item.name === "string" ? item.name : "";
    const name = raw.replace(/^models\//, "").trim();
    if (name) names.push(name);
  }
  return names;
}

function modelsPath(kind: string, base: URL) {
  if (kind === "gemini") return "/models";
  const path = base.pathname;
  const alreadyV1 = /\/v1\/?$/.test(path) || path.includes("/v1/");
  return alreadyV1 ? "/models" : "/v1/models";
}

/** Calls the provider's model list. The key is used as a header and then discarded. */
export async function probeUpstreamModels(input: { kind: string; baseUrl: string; apiKey: string }): Promise<ProbeResult> {
  const apiKey = input.apiKey.trim();
  if (!apiKey) return { ok: false, error: "Paste the API key, then test again." };
  let url: URL;
  try {
    const base = await assertUpstreamBaseUrl(input.baseUrl);
    url = upstreamRequestUrl(base, modelsPath(input.kind, base));
  } catch (error) {
    return { ok: false, error: error instanceof SafeUpstreamError ? error.message : "That base URL is not allowed." };
  }
  const headers: Record<string, string> = { Accept: "application/json" };
  if (input.kind === "anthropic") {
    headers["x-api-key"] = apiKey;
    headers["anthropic-version"] = "2023-06-01";
  } else if (input.kind === "gemini") {
    headers["x-goog-api-key"] = apiKey;
  } else {
    headers.Authorization = `Bearer ${apiKey}`;
  }
  const collected: string[] = [];
  let cursor: string | null = null;
  for (let page = 0; page < 40 && collected.length < MODEL_CAP; page += 1) {
    const pageUrl = new URL(url.href);
    if (input.kind === "anthropic") {
      pageUrl.searchParams.set("limit", "100");
      if (cursor) pageUrl.searchParams.set("after_id", cursor);
    }
    let response: Response;
    try {
      response = await fetch(pageUrl, { method: "GET", headers, redirect: "manual", signal: AbortSignal.timeout(20_000) });
    } catch (error) {
      const message = redactSecrets(error instanceof Error ? error.message : "The site did not respond.", [apiKey]);
      log("warn", "provider-probe-failed", { message });
      return { ok: false, error: "We could not reach that site. Check the address and try again." };
    }
    const text = await response.text();
    if (response.status >= 300 && response.status < 400) {
      return { ok: false, error: "That site tried to send us to a different address. Check the address." };
    }
    if (!response.ok) {
      log("warn", "provider-probe-rejected", { status: response.status });
      if (response.status === 401 || response.status === 403) {
        return { ok: false, error: "That key was rejected. Copy the whole key from the site and try again." };
      }
      if (response.status === 404) {
        return { ok: false, error: "That site has no model list at this address. Check the address and try again." };
      }
      return { ok: false, error: "That site did not accept the test. Check the address and the key, then try again." };
    }
    let parsed: { ids: string[]; cursor: string | null };
    try {
      parsed = pageModels(JSON.parse(text) as unknown);
    } catch {
      return { ok: false, error: "The site answered, but not with a list of models." };
    }
    collected.push(...parsed.ids);
    if (input.kind !== "anthropic" || !parsed.cursor) break;
    cursor = parsed.cursor;
  }
  const models = [...new Set(collected)].filter((id) => !id.includes(apiKey)).slice(0, MODEL_CAP);
  if (models.length === 0) return { ok: false, error: "The site answered, but it did not list any models." };
  return { ok: true, models };
}

export async function probeSavedProvider(providerId: string, refresh = false): Promise<ProbeResult> {
  if (!refresh) {
    const cached = listCache.get(providerId);
    if (cached) return { ok: true, models: cached.models };
  }
  const provider = await prisma.provider.findUnique({
    where: { id: providerId },
    select: { id: true, slug: true, kind: true, baseUrl: true, apiKey: true, enabled: true },
  });
  if (!provider) return { ok: false, error: "That site was removed." };
  const apiKey = await takeProviderKey(provider);
  if (!apiKey) return { ok: false, error: "This site has no saved key. Paste one, then test again." };
  const result = await probeUpstreamModels({ kind: provider.kind, baseUrl: provider.baseUrl, apiKey });
  if (result.ok) {
    const existing = listCache.get(providerId);
    listCache.set(providerId, {
      models: result.models,
      previous: existing?.models ?? null,
      fetchedAt: new Date().toISOString(),
    });
  }
  return result;
}
