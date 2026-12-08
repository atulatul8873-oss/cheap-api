"use server";

import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { adminHref } from "@/lib/admin-path";
import { adminRouteDecision } from "@/lib/admin-access";
import { getAdminUser, getSessionUser } from "@/lib/session";

export async function requireUser(options?: {allowTemporaryPassword?: boolean}) {
  const user = await getSessionUser();
  if (!user) {
    const path = (await headers()).get("x-pathname") || "/overview";
    const next = path.startsWith("/") && !path.startsWith("//") ? path : "/overview";
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
  if (user.banned) redirect("/login?banned=1");
  if (user.mustChangePassword && !options?.allowTemporaryPassword) redirect('/change-password');
  return user;
}

export async function requireAdmin() {
  const [admin, customer] = await Promise.all([getAdminUser(), getSessionUser()]);
  const decision = adminRouteDecision({ admin, customer });
  if (decision === "not-found") notFound();
  if (decision !== "allow" || !admin) redirect(adminHref("/login"));
  return admin;
}

export async function requestIp() {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim().slice(0, 64) || "local";
  return headerList.get("x-real-ip")?.slice(0, 64) || "local";
}

export async function appOrigin() {
  if (process.env.APP_URL) return process.env.APP_URL.replace(/\/$/, "");
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host") ?? "localhost:4317";
  const proto = headerList.get("x-forwarded-proto") ?? "http";
  return `${proto}://${host}`;
}
