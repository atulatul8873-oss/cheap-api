"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { isAdminRole } from "@/lib/roles";
import { getAdminUser } from "@/lib/session";
import { SETTING_DEFAULTS } from "@/lib/setting-defaults";
import { saveModelRecord, type ModelSaveInput } from "@/lib/model-admin";
import { addProviderKeyRecord, deleteProviderKeyRecord, deleteProviderRecord, replaceProviderKeyRecord, saveProviderRecord } from "@/lib/catalog-admin";
import { usdToMicros } from "@/lib/money";
import { fetchSiteModels } from "@/lib/model-fetch";
import { cachedModelList, probeUpstreamModels, rememberModelList } from "@/lib/proxy/probe";
import { redactSecrets } from "@/lib/secrets";
import { recordAudit } from "@/lib/audit";
import { assignTemporaryPassword, validNewPassword } from '@/lib/password-change';
import { hashPassword } from '@/lib/passwords';
import { newId, runBatch } from "@/lib/atomic";
import { adminHref } from "@/lib/admin-path";
import type { ActionResult } from "@/server/auth";

async function requireAdminActor(): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  const user = await getAdminUser();
  if (!user || user.banned || !isAdminRole(user.role)) return { ok: false, error: "Not allowed." };
  return { ok: true, id: user.id };
}

export async function setCustomerPasswordAction(input: {userId: string; password: string}): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  if (typeof input?.userId !== 'string' || !validNewPassword(input?.password,12)) return {ok:false,error:'Use at least 12 characters and no more than 72 UTF-8 bytes.'};
  try {
    if (!await assignTemporaryPassword({actorId:actor.id,userId:input.userId,hash:await hashPassword(input.password)})) return {ok:false,error:'Only customer accounts can be reset here.'};
  } catch {return {ok:false,error:'Could not confirm the password reset. Try again.'};}
  revalidatePath('/admin/users');
  revalidatePath(adminHref('/users'));
  return {ok:true};
}

export async function setBanAction(userId: string, banned: boolean): Promise<ActionResult> {
  const admin = await requireAdminActor();
  if (!admin.ok) return admin;
  if (admin.id === userId) return { ok: false, error: "You cannot ban your own account." };
  await prisma.user.update({ where: { id: userId }, data: { banned } });
  if (banned) await prisma.session.deleteMany({ where: { userId } });
  revalidatePath("/admin/users");
  await recordAudit(admin.id, banned ? "user.ban" : "user.unban", userId);
  return { ok: true };
}

export async function adjustBalanceAction(input: { userId: string; amountUsd: string; direction: "add" | "remove" }): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const raw = typeof input?.amountUsd === 'string' ? input.amountUsd.trim() : '';
  if (!/^\d{1,4}(?:\.\d{1,6})?$/.test(raw) || !input.userId || !['add','remove'].includes(input.direction)) return {ok:false,error:'Enter a valid USD amount.'};
  const micros = usdToMicros(Number(raw));
  if (micros < 1 || micros > 2147483647) return {ok:false,error:'Enter an amount between $0.000001 and $2,147.483647.'};
  const delta = input.direction === 'add' ? micros : -micros;
  const audit = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '');
  const date = pg ? "(to_timestamp(?::double precision/1000) AT TIME ZONE 'UTC')" : '?';
  const lock = pg ? [{sql:'UPDATE "User" SET "balanceCredits"="balanceCredits" WHERE "id"=?',params:[input.userId]}] : [];
  const counts = await runBatch([...lock,
    {sql:`INSERT INTO "AuditLog" ("id","actorId","action","target","detail","createdAt") SELECT ?,?,?,u."id",?,${date} FROM "User" u WHERE u."id"=? AND u."balanceCredits" BETWEEN ? AND ? AND EXISTS (SELECT 1 FROM "User" a WHERE a."id"=? AND a."role"='ADMIN' AND NOT a."banned")`,params:[audit,actor.id,`balance.${input.direction}`,raw,Date.now(),input.userId,Math.max(0,-delta),2147483647-Math.max(0,delta),actor.id]},
    {sql:`UPDATE "User" SET "balanceCredits"="balanceCredits"+? WHERE "id"=? AND EXISTS (SELECT 1 FROM "AuditLog" WHERE "id"=?)`,params:[delta,input.userId,audit]},
  ]);
  if (counts.at(-1) !== 1) return {ok:false,error:'Adjustment not applied. Check the available balance, balance limit, and admin access.'};
  revalidatePath('/admin/users');
  if (adminHref('/users') !== '/admin/users') revalidatePath(adminHref('/users'));
  for (const path of ['/overview','/topup','/chat']) revalidatePath(path);
  return { ok: true };
}

export async function setUserBalanceAction(input: { userId: string; amountUsd: string; expectedCredits: number }): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const raw = typeof input.amountUsd === 'string' ? input.amountUsd.trim() : '';
  if (!/^\d{1,4}(?:\.\d{1,6})?$/.test(raw)) return {ok:false,error:'Enter a nonnegative USD balance.'};
  const amount = usdToMicros(Number(raw));
  if (amount > 2147483647) return {ok:false,error:'Maximum supported balance is $2,147.483647.'};
  if (!Number.isSafeInteger(input.expectedCredits) || typeof input.userId !== 'string' || !input.userId) return {ok:false,error:'Refresh the user list and try again.'};
  const audit = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '');
  const date = pg ? '(to_timestamp(?::double precision/1000) AT TIME ZONE \'UTC\')' : '?';
  const lock = pg ? [{sql:'UPDATE "User" SET "balanceCredits"="balanceCredits" WHERE "id"=?',params:[input.userId]}] : [];
  const changes = await runBatch([...lock,
    {sql:`INSERT INTO "AuditLog" ("id","actorId","action","target","detail","createdAt") SELECT ?,?,'balance.set',"id",?,${date} FROM "User" WHERE "id"=? AND "balanceCredits"=?`,params:[audit,actor.id,JSON.stringify({previousCredits:input.expectedCredits,newCredits:amount}),Date.now(),input.userId,input.expectedCredits]},
    {sql:`UPDATE "User" SET "balanceCredits"=? WHERE "id"=? AND EXISTS (SELECT 1 FROM "AuditLog" WHERE "id"=?)`,params:[amount,input.userId,audit]},
  ]);
  if (changes.at(-1) !== 1) return {ok:false,error:'The balance changed or the user was removed. Refresh and try again.'};
  revalidatePath('/admin/users');
  if (adminHref('/users') !== '/admin/users') revalidatePath(adminHref('/users'));
  revalidatePath('/overview');
  revalidatePath('/topup');
  return {ok:true};
}

export async function saveModelAction(input: ModelSaveInput): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const result = await saveModelRecord(input);
  if (!result.ok) return result;
  revalidatePath("/admin/providers");
  revalidatePath("/admin/models");
  revalidatePath("/models");
  revalidatePath("/pricing");
  revalidatePath("/");
  await recordAudit(actor.id, "model.save", input.publicName);
  return { ok: true };
}

export async function setModelFreeAction(id: string, free: boolean): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  if (typeof id !== 'string' || typeof free !== 'boolean') return {ok:false,error:'Invalid free model setting.'};
  const audit = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '');
  const date = pg ? "(to_timestamp(?::double precision/1000) AT TIME ZONE 'UTC')" : '?';
  const value = pg ? '(?::integer <> 0)' : '?';
  const [,updated] = await runBatch([
    {sql:`INSERT INTO "AuditLog" ("id","actorId","action","target","createdAt") SELECT ?,?,?,m."id",${date} FROM "Model" m WHERE m."id"=? AND EXISTS (SELECT 1 FROM "User" u WHERE u."id"=? AND u."role"='ADMIN' AND NOT u."banned")`,params:[audit,actor.id,free?'model.free':'model.paid',Date.now(),id,actor.id]},
    {sql:`UPDATE "Model" SET "freeForCustomers"=${value} WHERE "id"=? AND EXISTS (SELECT 1 FROM "AuditLog" WHERE "id"=?)`,params:[free?1:0,id,audit]},
  ]);
  if (updated !== 1) return {ok:false,error:'The model is unavailable or your admin access changed.'};
  for (const path of ['/admin/providers',adminHref('/providers'),'/admin/models','/models','/pricing','/chat','/']) revalidatePath(path);
  return {ok:true};
}

export async function deleteModelAction(id: string): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  await prisma.model.delete({ where: { id } });
  revalidatePath("/admin/providers");
  revalidatePath("/admin/models");
  revalidatePath("/models");
  await recordAudit(actor.id, "model.delete", id);
  return { ok: true };
}

export async function saveProviderAction(input: {
  id?: string;
  name: string;
  kind: string;
  baseUrl: string;
  apiKey: string;
  enabled: boolean;
}): Promise<ActionResult<{ id?: string }>> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const result = await saveProviderRecord(input);
  if (!result.ok) return result;
  revalidatePath("/admin/providers");
  revalidatePath("/admin/models");
  await recordAudit(actor.id, "provider.save", input.name.trim());
  return { ok: true, id: result.id };
}

export async function addProviderKeyAction(providerId: string, apiKey: string): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const result = await addProviderKeyRecord(providerId, apiKey);
  if (!result.ok) return result;
  revalidatePath("/admin/providers");
  await recordAudit(actor.id, "provider.key.add", providerId);
  return { ok: true };
}

export async function replaceProviderKeyAction(keyId: string, apiKey: string): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const result = await replaceProviderKeyRecord(keyId, apiKey);
  if (!result.ok) return result;
  revalidatePath("/admin/providers");
  await recordAudit(actor.id, "provider.key.replace", keyId);
  return { ok: true };
}

export async function testProviderAction(input: { providerId?: string; kind: string; baseUrl: string; apiKey: string; refresh?: boolean }): Promise<ActionResult<{ models: string[]; fresh: string[]; missing: string[]; fetchedAt: string | null }>> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const pasted = input.apiKey.trim();
  if (!pasted && input.providerId) {
    const listed = await fetchSiteModels(input.providerId);
    if (!listed.ok) return { ok: false, error: listed.error };
    return { ok: true, models: listed.models, fresh: listed.fresh, missing: listed.missing, fetchedAt: listed.fetchedAt };
  }
  if (!pasted) return { ok: false, error: "Paste the API key, then test again." };
  const result = await probeUpstreamModels({ kind: input.kind, baseUrl: input.baseUrl, apiKey: pasted });
  if (!result.ok) return { ok: false, error: redactSecrets(result.error, [pasted]) };
  if (input.providerId) rememberModelList(input.providerId, result.models);
  return { ok: true, models: result.models, fresh: [], missing: [], fetchedAt: null };
}

export async function rememberModelsAction(providerId: string, models: string[]): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const clean = models.filter((id) => typeof id === "string" && id.trim() && id.length <= 160 && !id.includes("\n")).slice(0, 8000);
  rememberModelList(providerId, clean);
  return { ok: true };
}

export async function readCachedModelsAction(providerId: string): Promise<ActionResult<{ models: string[] | null }>> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  return { ok: true, models: cachedModelList(providerId) };
}

export async function deleteProviderAction(id: string): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const result = await deleteProviderRecord(id);
  if (!result.ok) return result;
  revalidatePath("/admin/providers");
  revalidatePath("/admin/models");
  await recordAudit(actor.id, "provider.delete", id);
  return { ok: true };
}

export async function deleteProviderKeyAction(id: string): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  await deleteProviderKeyRecord(id);
  revalidatePath("/admin/providers");
  await recordAudit(actor.id, "provider.key.delete", id);
  return { ok: true };
}

export async function savePromoAction(input: {
  code: string;
  type: string;
  value: string;
  maxUses: string;
  expiresAt: string;
}): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const code = input.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) return { ok: false, error: "Use 3-40 letters, numbers, dashes, or underscores." };
  const parsed = Number(input.value);
  if (!Number.isFinite(parsed) || parsed <= 0) return { ok: false, error: "Enter a value above zero." };
  const type = input.type === "percent" ? "percent" : "fixed";
  const value = type === "fixed" ? usdToMicros(parsed) : parsed;
  const maxUses = input.maxUses.trim() ? Number(input.maxUses) : null;
  if (maxUses != null && (!Number.isInteger(maxUses) || maxUses <= 0)) return { ok: false, error: "Max uses must be a whole number." };
  const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
  if (expiresAt && Number.isNaN(expiresAt.getTime())) return { ok: false, error: "Expiry is not a valid date." };
  await prisma.promoCode.upsert({
    where: { code },
    update: { type, value, maxUses, expiresAt, active: true },
    create: { code, type, value, maxUses, expiresAt, active: true },
  });
  revalidatePath("/admin/promos");
  await recordAudit(actor.id, "promo.save", code);
  return { ok: true };
}

export async function setPromoActiveAction(id: string, active: boolean): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  await prisma.promoCode.update({ where: { id }, data: { active } });
  revalidatePath("/admin/promos");
  await recordAudit(actor.id, active ? "promo.enable" : "promo.disable", id);
  return { ok: true };
}

export async function saveSettingsAction(input: Record<keyof typeof SETTING_DEFAULTS, string>): Promise<ActionResult> {
  const actor = await requireAdminActor();
  if (!actor.ok) return actor;
  const numeric: Array<keyof typeof SETTING_DEFAULTS> = ["referralCommissionPercent", "minTopupUsd"];
  for (const key of numeric) {
    const parsed = Number(input[key]);
    if (!Number.isFinite(parsed) || parsed < 0) return { ok: false, error: `${key} must be a number.` };
  }
  if (!input.supportEmail.trim() || !input.siteName.trim()) {
    return { ok: false, error: "Support email and site name are required." };
  }
  // Each setting is an independent upsert, so no transaction is needed (and D1 has none).
  for (const key of Object.keys(SETTING_DEFAULTS) as Array<keyof typeof SETTING_DEFAULTS>) {
    await prisma.setting.upsert({ where: { key }, update: { value: input[key].trim() }, create: { key, value: input[key].trim() } });
  }
  revalidatePath("/admin/settings");
  revalidatePath("/", "layout");
  await recordAudit(actor.id, "settings.save");
  return { ok: true };
}
