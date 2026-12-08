import { createHmac, timingSafeEqual } from "node:crypto";

export function sortForSignature(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortForSignature);
  if (value && typeof value === "object") {
    const source = value as Record<string, unknown>;
    const sorted: Record<string, unknown> = {};
    for (const key of Object.keys(source).sort()) {
      sorted[key] = sortForSignature(source[key]);
    }
    return sorted;
  }
  return value;
}

export function signNowPaymentsPayload(payload: unknown, secret: string): string {
  const body = JSON.stringify(sortForSignature(payload));
  return createHmac("sha512", secret).update(body).digest("hex");
}

export function verifyNowPaymentsSignature(rawBody: string, signature: string | null, secret: string): boolean {
  if (!signature || !secret) return false;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return false;
  }
  const expected = signNowPaymentsPayload(parsed, secret);
  const left = Buffer.from(expected);
  const right = Buffer.from(signature);
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}
