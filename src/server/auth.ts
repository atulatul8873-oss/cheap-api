"use server";
import {verifyRecaptcha} from '@/lib/recaptcha';

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { generateApiKey } from "@/lib/keys";
import { loginIsBlocked, noteLoginFailure } from "@/lib/login-guard";
import { hitRateLimit } from "@/lib/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/passwords";
import { prisma } from "@/lib/db";
import { requestIp } from "@/lib/guard";
import { adminHref } from "@/lib/admin-path";
import { isAdminRole } from "@/lib/roles";
import { createAdminSession, createSession, destroyAdminSession, destroySession } from "@/lib/session";
import { turnstileError, verifyTurnstile } from "@/lib/turnstile";
import { openSecret } from "@/lib/secrets";
import { verifyTotp } from "@/lib/totp";

export type ActionResult<T extends object = object> =
  | ({ ok: true } & T)
  | { ok: false; error: string; fields?: Record<string, string> };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function uniqueReferralCode() {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = randomBytes(5).toString("hex");
    const existing = await prisma.user.findUnique({ where: { referralCode: code } });
    if (!existing) return code;
  }
  return randomBytes(8).toString("hex");
}

async function requireHuman(token: string | undefined, ip: string): Promise<{ ok: false; error: string } | null> {
  const message = turnstileError(await verifyTurnstile(token ?? "", ip));
  return message ? { ok: false, error: message } : null;
}

export async function signupAction(input: { name: string; email: string; password: string; ref?: string; turnstileToken?: string }): Promise<ActionResult<{ apiKey: string; needsVerification: boolean }>> {
  const ip = await requestIp();
  if (!await verifyRecaptcha(input.turnstileToken)) return {ok:false,error:"Complete Google reCAPTCHA and try again."};
  if (await hitRateLimit(`signup:${ip}`, 5, 60 * 60 * 1000)) {
    return { ok: false, error: "Too many sign-ups from this network. Try again later." };
  }
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (name.length < 1 || name.length > 80) return { ok: false, error: "Enter your name." };
  if (!emailPattern.test(email) || email.length > 160) return { ok: false, error: "Enter a valid email." };
  if (input.password.length < 8 || input.password.length > 200) return { ok: false, error: "Use at least 8 characters." };

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { ok: false, error: "An account with that email already exists." };

  let referredById: string | undefined;
  const ref = input.ref?.trim();
  if (ref) {
    const referrer = await prisma.user.findUnique({ where: { referralCode: ref } });
    const sameIp = Boolean(referrer && ((referrer.signupIp && referrer.signupIp === ip) || referrer.lastIp === ip));
    if (referrer && !referrer.banned && !sameIp) referredById = referrer.id;
  }

  const key = generateApiKey();
  const user = await prisma.user.create({
    data: {
      email,
      name,
      passwordHash: await hashPassword(input.password),
      referralCode: await uniqueReferralCode(),
      referredById,
      signupIp: ip,
      lastIp: ip,
      emailVerifiedAt: new Date(),
      keys: {
        create: { name: "default", keyHash: key.keyHash, prefix: key.prefix, last4: key.last4, allowedModels: "[]" },
      },
    },
  });
  return { ok: true, apiKey: key.plaintext, needsVerification: false };
}

const LOGIN_TIMING_PAD = "$2b$10$NNNFvBZN6ZDWd2cPeIyVbeS7X6XK6xCv12wCGq09Yz1UCBe0rl8We";

export async function loginAction(input: { email: string; password: string; turnstileToken?: string }): Promise<ActionResult<{ mustChangePassword: boolean }>> {
  const ip = await requestIp();
  if (!await verifyRecaptcha(input.turnstileToken)) return {ok:false,error:"Complete Google reCAPTCHA and try again."};
  const email = input.email.trim().toLowerCase();
  if (await loginIsBlocked(ip, email)) {
    return { ok: false, error: "Too many attempts. Wait a few minutes and try again." };
  }
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await verifyPassword(input.password, user?.passwordHash || LOGIN_TIMING_PAD);
  if (!user || !passwordOk) {
    await noteLoginFailure(ip, email);
    return { ok: false, error: "Email or password is incorrect." };
  }
  if (user.banned) return { ok: false, error: "This account is disabled. Contact support." };
  await prisma.user.update({ where: { id: user.id }, data: { lastIp: ip } });
  await createSession(user.id);
  return { ok: true, mustChangePassword:user.mustChangePassword };
}

export async function loginFormAction(_prev: ActionResult<{ next: string }> | null, formData: FormData): Promise<ActionResult<{ next: string }>> {
  const result = await loginAction({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    turnstileToken: String(formData.get("g-recaptcha-response") ?? ""),
  });
  if (result.ok) return {ok:true,next:result.mustChangePassword ? '/change-password' : await safeNextPath(String(formData.get("next") ?? ""))};
  return result;
}

export async function logoutAction() {
  await destroySession();
  redirect("/login");
}

export async function adminLoginAction(input: { email: string; password: string; turnstileToken?: string; totp?: string }): Promise<ActionResult> {
  const ip = await requestIp();
  const human = await requireHuman(input.turnstileToken, ip);
  if (human) return human;
  const email = input.email.trim().toLowerCase();
  const guardEmail = `admin:${email}`;
  if (await loginIsBlocked(ip, guardEmail)) {
    return { ok: false, error: "Too many attempts. Wait a few minutes and try again." };
  }
  const user = await prisma.user.findUnique({ where: { email } });
  const passwordOk = await verifyPassword(input.password, user?.passwordHash || LOGIN_TIMING_PAD);
  if (!user || !passwordOk || !isAdminRole(user.role)) {
    await noteLoginFailure(ip, guardEmail);
    return { ok: false, error: "Email or password is incorrect." };
  }
  if (user.banned) return { ok: false, error: "This account is disabled." };
  if (user.totpEnabled) {
    if (!user.totpSecret || !verifyTotp(openSecret(user.totpSecret), input.totp ?? "")) {
      return { ok: false, error: "Enter the 6-digit code from your authenticator." };
    }
  }
  await createAdminSession(user.id);
  return { ok: true };
}

export async function adminLoginFormAction(_prev: ActionResult<{ next: string }> | null, formData: FormData): Promise<ActionResult<{ next: string }>> {
  const result = await adminLoginAction({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    turnstileToken: String(formData.get("cf-turnstile-response") ?? ""),
    totp: String(formData.get("totp") ?? ""),
  });
  // Finish the action and send Set-Cookie before the browser navigates through Access.
  if (result.ok) return {ok:true,next:adminHref('/')};
  return result;
}

export async function adminLogoutAction() {
  await destroyAdminSession();
  redirect(adminHref("/login"));
}

export async function safeNextPath(value: string | null | undefined) {
  if (!value || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020\u007f]/.test(value)) return '/overview';
  const target = new URL(value,'https://local.invalid');
  if (target.origin !== 'https://local.invalid' || target.pathname.startsWith('/login') || target.pathname === '/change-password') return '/overview';
  return target.pathname + target.search + target.hash;
}
