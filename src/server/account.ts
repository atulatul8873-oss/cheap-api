"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { consumeEmailToken, issueEmailToken } from "@/lib/email-token";
import { requestIp, requireUser } from "@/lib/guard";
import { mailIsConfigured } from "@/lib/mail";
import { validNewPassword } from '@/lib/password-change';
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { hitRateLimit } from "@/lib/rate-limit";
import { openSecret, sealSecret } from "@/lib/secrets";
import { destroySession, getAdminUser } from "@/lib/session";
import { createTotpSecret, totpUri, verifyTotp } from "@/lib/totp";
import { turnstileError, verifyTurnstile } from "@/lib/turnstile";
import type { ActionResult } from "@/server/auth";

export async function updateProfileAction(name: string): Promise<ActionResult> {
  const user = await requireUser();
  const trimmed = name.trim();
  if (trimmed.length < 1 || trimmed.length > 80) return { ok: false, error: "Enter a name up to 80 characters." };
  await prisma.user.update({ where: { id: user.id }, data: { name: trimmed } });
  revalidatePath("/profile");
  return { ok: true };
}

export async function changePasswordAction(input: { current: string; next: string }): Promise<ActionResult> {
  const user = await requireUser({allowTemporaryPassword:true});
  if (!validNewPassword(input?.next, user.mustChangePassword ? 12 : 8)) return {ok:false,error:'Use at least '+(user.mustChangePassword ? 12 : 8)+' characters and no more than 72 UTF-8 bytes.'};
  if (typeof input.current !== 'string' || !(await verifyPassword(input.current, user.passwordHash))) return { ok: false, error: "Current password is incorrect." };
  if (user.mustChangePassword && await verifyPassword(input.next,user.passwordHash)) return {ok:false,error:'Choose a password different from the temporary password.'};
  const changed = await prisma.user.updateMany({ where: { id:user.id, passwordHash:user.passwordHash, banned:false }, data: { passwordHash: await hashPassword(input.next),mustChangePassword:false } });
  if (changed.count !== 1) return {ok:false,error:'Your password changed. Sign in and try again.'};
  if (user.mustChangePassword) {
    await prisma.session.deleteMany({where:{userId:user.id,kind:'customer'}});
    await destroySession();
  }
  return { ok: true };
}

export async function setThemeAction(theme: "dark" | "light" | "system"): Promise<ActionResult> {
  const user = await requireUser();
  await prisma.user.update({ where: { id: user.id }, data: { theme } });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteAccountAction(input: { email: string; password: string }): Promise<ActionResult> {
  const user = await requireUser();
  if (input.email.trim().toLowerCase() !== user.email) return { ok: false, error: "Type your email to confirm." };
  if (!(await verifyPassword(input.password, user.passwordHash))) return { ok: false, error: "Password is incorrect." };
  if (user.role === "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN", banned: false } });
    if (admins <= 1) return { ok: false, error: "Create another admin before deleting this account." };
  }
  try { await prisma.user.delete({ where: { id: user.id } }); }
  catch (error) {
    if (typeof error === 'object' && error && 'code' in error && error.code === 'P2003') return { ok: false, error: 'This account has billing records. Contact support for account closure.' };
    throw error;
  }
  await destroySession();
  redirect("/");
}

export async function requestResetAction(emailRaw: string, turnstileToken: string): Promise<ActionResult> {
  if (!mailIsConfigured()) {
    return { ok: false, error: "Self-service password reset is unavailable on this deployment. Contact support." };
  }
  const ip = await requestIp();
  const human = turnstileError(await verifyTurnstile(turnstileToken, ip));
  if (human) return { ok: false, error: human };
  if (await hitRateLimit(`reset:${ip}`, 5, 60 * 60 * 1000)) return { ok: false, error: "Too many reset requests. Try again later." };
  const email = emailRaw.trim().toLowerCase();
  const user = await prisma.user.findUnique({ where: { email } });
  if (user && user.emailVerifiedAt) {
    await issueEmailToken(user.id, email, "reset").catch(() => undefined);
  }
  return { ok: true };
}

export async function resetPasswordAction(token: string, password: string): Promise<ActionResult> {
  if (password.length < 8 || password.length > 200) return { ok: false, error: "Use at least 8 characters." };
  const user = await consumeEmailToken(token, "reset");
  if (!user) return { ok: false, error: "That reset link is invalid or expired." };
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password),mustChangePassword:false } });
  await prisma.session.deleteMany({ where: { userId: user.id } });
  return { ok: true };
}

export async function verifyEmailAction(token: string): Promise<ActionResult> {
  const user = await consumeEmailToken(token, "verify");
  if (!user) return { ok: false, error: "That confirmation link is invalid or expired." };
  await prisma.user.update({ where: { id: user.id }, data: { emailVerifiedAt: new Date() } });
  return { ok: true };
}

export async function beginAdminTotpAction(): Promise<ActionResult<{ secret: string; uri: string }>> {
  const admin = await getAdminUser();
  if (!admin) return { ok: false, error: "Not allowed." };
  const secret = createTotpSecret();
  await prisma.user.update({ where: { id: admin.id }, data: { totpSecret: sealSecret(secret), totpEnabled: false } });
  return { ok: true, secret, uri: totpUri(admin.email, secret) };
}

export async function confirmAdminTotpAction(code: string): Promise<ActionResult> {
  const admin = await getAdminUser();
  if (!admin?.totpSecret) return { ok: false, error: "Start authenticator setup first." };
  if (!verifyTotp(openSecret(admin.totpSecret), code)) return { ok: false, error: "That code did not match." };
  await prisma.user.update({ where: { id: admin.id }, data: { totpEnabled: true } });
  return { ok: true };
}

export async function disableAdminTotpAction(code: string): Promise<ActionResult> {
  const admin = await getAdminUser();
  if (!admin?.totpEnabled || !admin.totpSecret) return { ok: false, error: "Authenticator is not on." };
  if (!verifyTotp(openSecret(admin.totpSecret), code)) return { ok: false, error: "That code did not match." };
  await prisma.user.update({ where: { id: admin.id }, data: { totpEnabled: false, totpSecret: null } });
  return { ok: true };
}
