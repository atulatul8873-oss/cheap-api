import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";

const PREFIX = "enc:v1:";

const ENV_KEY_BY_SLUG: Record<string, string> = {
  openai: "OPENAI_API_KEY",
  anthropic: "ANTHROPIC_API_KEY",
  google: "GOOGLE_API_KEY",
  deepseek: "DEEPSEEK_API_KEY",
};

function encryptionKey(): Buffer {
  const raw = process.env.ENCRYPTION_KEY?.trim() ?? "";
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  if (raw.length >= 16) return scryptSync(raw, "cheap-api-v1", 32);
  throw new Error("Set ENCRYPTION_KEY to 16 characters or more before saving a provider key.");
}

export function isSealed(stored: string): boolean {
  return stored.startsWith(PREFIX);
}

export function sealSecret(plain: string): string {
  if (!plain) return "";
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString("base64url")}.${tag.toString("base64url")}.${enc.toString("base64url")}`;
}

export function openSecret(stored: string): string {
  if (!stored) return "";
  if (!stored.startsWith(PREFIX)) return stored;
  try {
    const [ivB, tagB, dataB] = stored.slice(PREFIX.length).split(".");
    if (!ivB || !tagB || !dataB) throw new Error("incomplete");
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivB, "base64url"));
    decipher.setAuthTag(Buffer.from(tagB, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(dataB, "base64url")), decipher.final()]).toString("utf8");
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Set ENCRYPTION_KEY")) throw error;
    throw new Error("Provider key could not be unlocked.");
  }
}

/** Database value wins. An empty database value falls back to the matching env var, which is never written by seed. */
export function resolveProviderKey(slug: string, stored: string): string {
  const fromDb = stored ? openSecret(stored) : "";
  if (fromDb) return fromDb;
  const envName = ENV_KEY_BY_SLUG[slug];
  return envName ? process.env[envName]?.trim() || "" : "";
}

/** Mask computed from the plaintext at save time. Does not decrypt. */
export function maskProviderKey(plain: string): string {
  const last4 = plain.slice(-4);
  if (plain.startsWith("sk-")) return `sk-••••${last4}`;
  return `••••${last4}`;
}

export function redactSecrets(text: string, secrets: string[]): string {
  let out = text;
  for (const secret of secrets) {
    if (!secret || secret.length < 8 || !out.includes(secret)) continue;
    out = out.split(secret).join("[redacted]");
  }
  return out;
}

const CUSTOMER_OVERRIDE_KEYS = new Set([
  "base_url",
  "baseUrl",
  "url",
  "upstream",
  "upstream_url",
  "upstreamUrl",
  "api_key",
  "apiKey",
  "authorization",
  "Authorization",
]);

export function stripCustomerOverrides(body: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(body)) {
    if (!CUSTOMER_OVERRIDE_KEYS.has(key)) copy[key] = value;
  }
  return copy;
}
