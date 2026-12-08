const SAFE_SEGMENT = /^[a-z0-9][a-z0-9-]{1,62}$/;

const RESERVED = new Set([
  "login",
  "signup",
  "overview",
  "api",
  "v1",
  "docs",
  "pricing",
  "support",
  "models",
  "keys",
  "chat",
  "status",
  "topup",
  "referrals",
  "profile",
  "connect",
  "requests",
  "terms",
  "privacy",
  "refunds",
  "contacts",
]);

/** Public prefix for the operator panel. Empty ADMIN_PATH keeps /admin. */
export function adminBasePath(configured = process.env.ADMIN_PATH ?? ""): string {
  const raw = configured.trim().replace(/^\/+|\/+$/g, "").toLowerCase();
  if (!raw || raw === "admin" || !SAFE_SEGMENT.test(raw) || RESERVED.has(raw)) return "/admin";
  return `/${raw}`;
}

export function adminHref(suffix = ""): string {
  const base = adminBasePath();
  if (!suffix || suffix === "/") return base;
  const path = suffix.startsWith("/") ? suffix : `/${suffix}`;
  return `${base}${path}`;
}

/** When ADMIN_PATH hides the panel, the well-known /admin URL should 404. */
export function isHiddenAdminAlias(pathname: string): boolean {
  if (adminBasePath() === "/admin") return false;
  return pathname === "/admin" || pathname.startsWith("/admin/");
}
