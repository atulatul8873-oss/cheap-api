"use server";

import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { ADMIN_COOKIE, SESSION_COOKIE, SESSION_DAYS } from "@/lib/constants";
import { adminBasePath } from "@/lib/admin-path";
import { prisma } from "@/lib/db";
import { cookiesAreSecure } from "@/lib/env";
import { isAdminRole } from "@/lib/roles";
import { hashSessionToken } from "@/lib/session-hash";

export async function userFromToken(token: string | undefined, kind: "customer" | "admin") {
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashSessionToken(token) },
    include: { user: true },
  });
  if (!session || session.kind !== kind) return null;
  if (session.expiresAt.getTime() <= Date.now()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (session.user.banned) return null;
  if (kind === "admin" && !isAdminRole(session.user.role)) return null;
  return session.user;
}

export const getSessionUser = cache(async () => {
  const jar = await cookies();
  return userFromToken(jar.get(SESSION_COOKIE)?.value, "customer");
});

export const getAdminUser = cache(async () => {
  const jar = await cookies();
  return userFromToken(jar.get(ADMIN_COOKIE)?.value, "admin");
});

async function writeSession(userId: string, kind: "customer" | "admin") {
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await prisma.session.create({
    data: { userId, tokenHash: hashSessionToken(token), kind, expiresAt },
  });
  const jar = await cookies();
  const name = kind === "admin" ? ADMIN_COOKIE : SESSION_COOKIE;
  jar.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: cookiesAreSecure(),
    path: kind === "admin" ? adminBasePath() : "/",
    expires: expiresAt,
  });
}

export async function createSession(userId: string) {
  await writeSession(userId, "customer");
}

export async function createAdminSession(userId: string) {
  await writeSession(userId, "admin");
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token), kind: "customer" } });
  }
  jar.delete(SESSION_COOKIE);
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) {
    await prisma.session.deleteMany({ where: { tokenHash: hashSessionToken(token), kind: "admin" } });
  }
  jar.delete({ name: ADMIN_COOKIE, path: adminBasePath() });
}
