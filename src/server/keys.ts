"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/guard";
import { generateApiKey } from "@/lib/keys";
import { usdToMicros } from "@/lib/money";
import type { ActionResult } from "@/server/auth";

function parseLimit(value: string): number | null | "bad" {
  const trimmed = value.trim().replace(/[$,]/g, "");
  if (!trimmed) return null;
  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed <= 0) return "bad";
  return usdToMicros(parsed);
}

function parseExpiry(value: string): Date | null | "bad" {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "bad";
  return date;
}

export async function createKeyAction(input: {
  name: string;
  spendLimit: string;
  expiresAt: string;
  allowedModels: string[];
}): Promise<ActionResult<{ apiKey: string }>> {
  const user = await requireUser();
  const name = input.name.trim();
  if (!name || name.length > 60) return { ok: false, error: "Give the key a name." };
  const spendLimitCredits = parseLimit(input.spendLimit);
  if (spendLimitCredits === "bad") return { ok: false, error: "Spend limit must be a dollar amount above zero, or blank." };
  const expiresAt = parseExpiry(input.expiresAt);
  if (expiresAt === "bad") return { ok: false, error: "Expiry date is not valid." };
  const key = generateApiKey();
  await prisma.apiKey.create({
    data: {
      userId: user.id,
      name,
      keyHash: key.keyHash,
      prefix: key.prefix,
      last4: key.last4,
      spendLimitCredits,
      expiresAt,
      allowedModels: '[]',
    },
  });
  revalidatePath("/keys");
  revalidatePath("/overview");
  return { ok: true, apiKey: key.plaintext };
}

export async function updateKeyAction(input: {
  id: string;
  name: string;
  spendLimit: string;
  expiresAt: string;
  allowedModels: string[];
}): Promise<ActionResult> {
  const user = await requireUser();
  const name = input.name.trim();
  if (!name || name.length > 60) return { ok: false, error: "Give the key a name." };
  const spendLimitCredits = parseLimit(input.spendLimit);
  if (spendLimitCredits === "bad") return { ok: false, error: "Spend limit must be a dollar amount above zero, or blank." };
  const expiresAt = parseExpiry(input.expiresAt);
  if (expiresAt === "bad") return { ok: false, error: "Expiry date is not valid." };
  const result = await prisma.apiKey.updateMany({
    where: { id: input.id, userId: user.id },
    data: { name, spendLimitCredits, expiresAt, allowedModels: JSON.stringify(input.allowedModels) },
  });
  if (result.count !== 1) return { ok: false, error: "Key not found." };
  revalidatePath("/keys");
  return { ok: true };
}

export async function revokeKeyAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const result = await prisma.apiKey.updateMany({ where: { id, userId: user.id }, data: { revoked: true } });
  if (result.count !== 1) return { ok: false, error: "Key not found." };
  revalidatePath("/keys");
  revalidatePath("/overview");
  return { ok: true };
}

export async function deleteKeyAction(id: string): Promise<ActionResult> {
  const user = await requireUser();
  const result = await prisma.apiKey.deleteMany({ where: { id, userId: user.id } }).catch((error: unknown) => {
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2003') return null;
    throw error;
  });
  if (!result) return { ok: false, error: 'This key has billing records and cannot be deleted. Revoke it instead.' };
  if (result.count !== 1) return { ok: false, error: "Key not found." };
  revalidatePath("/keys");
  revalidatePath("/overview");
  return { ok: true };
}
