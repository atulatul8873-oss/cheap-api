import { prisma } from "@/lib/db";
import { fingerprintProviderKey, sealedKeyFields } from "@/lib/provider-key-record";
import { isSealed, maskProviderKey, openSecret, resolveProviderKey } from "@/lib/secrets";

type ProviderRow = { id: string; slug: string; apiKey: string; enabled: boolean };

async function rememberPlaintext(id: string, plain: string) {
  await prisma.providerKey.update({
    where: { id },
    data: { last4: plain.slice(-4), mask: maskProviderKey(plain), fingerprint: fingerprintProviderKey(plain) },
  }).catch(() => undefined);
}

/** Use the first configured key only. Disabling it must not select a backup. */
export async function takeProviderKey(provider: ProviderRow): Promise<string> {
  if (!provider.enabled) return "";
  const chosen = await prisma.providerKey.findFirst({
    where: { providerId: provider.id },
    orderBy: [{createdAt:'asc'},{id:'asc'}],
  });
  if (!chosen) return resolveProviderKey(provider.slug, provider.apiKey);
  if (!chosen.enabled || !chosen.apiKey) return "";
  if (!isSealed(chosen.apiKey)) {
    const plain = chosen.apiKey;
    const fields = sealedKeyFields(plain);
    await prisma.providerKey.update({ where: { id: chosen.id }, data: fields }).catch(() => undefined);
    return plain;
  }
  const plain = openSecret(chosen.apiKey);
  if (plain && !chosen.mask) await rememberPlaintext(chosen.id, plain);
  return plain;
}
