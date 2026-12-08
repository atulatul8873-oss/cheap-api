import { createHash } from "node:crypto";
import { maskProviderKey, sealSecret } from "@/lib/secrets";

export function fingerprintProviderKey(plain: string) {
  return createHash("sha256").update(plain).digest("hex");
}

/** Ciphertext plus the only fields the browser is allowed to see. */
export function sealedKeyFields(plain: string) {
  return {
    apiKey: sealSecret(plain),
    last4: plain.slice(-4),
    mask: maskProviderKey(plain),
    fingerprint: fingerprintProviderKey(plain),
  };
}
