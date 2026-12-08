import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isHiddenAdminAlias } from "@/lib/admin-path";

const CONSOLE_PREFIXES = ["/overview", "/keys", "/requests", "/models", "/chat", "/topup", "/referrals", "/profile", "/support"];

function needsPathname(pathname: string) {
  return CONSOLE_PREFIXES.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (isHiddenAdminAlias(pathname)) {
    return new NextResponse("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  if (request.method !== "GET" && request.method !== "HEAD" && request.method !== "OPTIONS") {
    const webhook = pathname.startsWith("/api/webhooks/");
    const api = pathname.startsWith("/v1/");
    if (!webhook && !api) {
      const origin = request.headers.get("origin");
      const host = request.headers.get("host");
      if (origin && host) {
        const allowed = new Set([`https://${host}`, `http://${host}`]);
        const appUrl = process.env.APP_URL?.replace(/\/$/, "");
        if (appUrl) allowed.add(appUrl);
        if (!allowed.has(origin)) return new NextResponse("Forbidden", { status: 403 });
      }
    }
  }
  if (!needsPathname(pathname)) return NextResponse.next();
  const headers = new Headers(request.headers);
  headers.set("x-pathname", pathname);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
