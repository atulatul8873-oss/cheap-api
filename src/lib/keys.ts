import { createHash, randomBytes } from "node:crypto";
import type { ApiKey, User } from "@prisma/client";
import { prisma } from "@/lib/db";

export function hashApiKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

export function generateApiKey(): { plaintext: string; keyHash: string; prefix: string; last4: string } {
  const plaintext = `sk-${randomBytes(24).toString("hex")}`;
  return {
    plaintext,
    keyHash: hashApiKey(plaintext),
    prefix: plaintext.slice(0, 11),
    last4: plaintext.slice(-4),
  };
}

export function assertModelAllowed(allowedJson: string, model: string): boolean {
  let parsed: unknown;
  try {
    parsed = JSON.parse(allowedJson || "[]");
  } catch {
    return false;
  }
  if (!Array.isArray(parsed) || parsed.length === 0) return true;
  return parsed.map(String).includes(model);
}

export type KeyAuth =
  | { ok: true; user: User; apiKey: ApiKey }
  | { ok: false; status: 401 | 403; message: string; type: string };

export async function authenticateApiKey(raw: string | null | undefined, options?: { checkSpendLimit?: boolean }): Promise<KeyAuth> {
  if (!raw || !raw.startsWith("sk-") || raw.length < 12) {
    return { ok: false, status: 401, message: "Missing or invalid API key", type: "invalid_api_key" };
  }
  const apiKey = await prisma.apiKey.findUnique({
    where: { keyHash: hashApiKey(raw) },
    include: { user: true },
  });
  if (!apiKey || apiKey.revoked) {
    return { ok: false, status: 401, message: "Invalid API key", type: "invalid_api_key" };
  }
  if (apiKey.expiresAt && apiKey.expiresAt.getTime() <= Date.now()) {
    return { ok: false, status: 401, message: "API key expired", type: "invalid_api_key" };
  }
  if (apiKey.user.banned) {
    return { ok: false, status: 403, message: "This account is disabled", type: "account_disabled" };
  }
  if (!apiKey.user.emailVerifiedAt) {
    return { ok: false, status: 403, message: "Confirm your email before using this key", type: "account_disabled" };
  }
  if (options?.checkSpendLimit !== false && apiKey.spendLimitCredits != null && apiKey.spentCredits >= apiKey.spendLimitCredits) {
    return { ok: false, status: 403, message: "Spend limit reached for this key", type: "spend_limit" };
  }
  return { ok: true, user: apiKey.user, apiKey };
}

export function keyFromRequest(request: Request): string | null {
  const authorization = request.headers.get("authorization");
  if (authorization?.toLowerCase().startsWith("bearer ")) {
    return authorization.slice(7).trim();
  }
  const header = request.headers.get("x-api-key");
  return header?.trim() || null;
}
