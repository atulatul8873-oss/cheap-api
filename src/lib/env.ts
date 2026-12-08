import { z } from "zod";

const PLACEHOLDERS = new Set([
  "change-me-to-a-long-random-string",
  "change-me-to-32-characters-minimum",
  "local-dev-session-secret-change-me-please",
  "local-dev-encryption-key-change-me-now",
  "dev-only-change-this-session-secret",
  "mock-ipn-secret",
  "test-ipn-secret",
  "test-session-secret",
  "test-encryption-key-at-least-32-chars",
  "your-app-id",
  "your-app-secret",
  "your-turnstile-site-key",
  "your-turnstile-secret",
  "replace-with-a-long-password",
  "3x00000000000000000000FF",
  "1x00000000000000000000AA",
  "2x00000000000000000000AB",
  "1x0000000000000000000000000000000AA",
  "2x0000000000000000000000000000000AA",
]);

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  SESSION_SECRET: z.string().min(24),
  ENCRYPTION_KEY: z.string().min(24),
  ADMIN_EMAIL: z.string().email(),
  ADMIN_PASSWORD: z.string().min(8),
  TURNSTILE_SITE_KEY: z.string().min(8),
  NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().min(8),
  TURNSTILE_SECRET_KEY: z.string().min(8),
  APP_URL: z.string().url(),
  UPSTREAM_MODE: z.enum(["live", "mock"]).default("live"),
  PAYMENTS_MODE: z.enum(["nowpayments", "mock"]).default("nowpayments"),
  NOWPAYMENTS_API_KEY: z.string().optional(),
  NOWPAYMENTS_IPN_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
});

export function productionEnvError(source: Record<string, string | undefined>): string | null {
  const parsed = schema.safeParse({
    ...source,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: source.NEXT_PUBLIC_TURNSTILE_SITE_KEY || source.TURNSTILE_SITE_KEY,
    UPSTREAM_MODE: source.UPSTREAM_MODE || "live",
    PAYMENTS_MODE: source.PAYMENTS_MODE || "nowpayments",
  });
  if (!parsed.success) {
    const fields = parsed.error.issues.map((issue) => issue.path.join(".") || "env").join(", ");
    return `Refusing to start. Missing or invalid production settings: ${fields}`;
  }
  const data = parsed.data;
  if (data.UPSTREAM_MODE === "mock" || data.PAYMENTS_MODE === "mock") {
    return "Refusing to start. Production cannot use UPSTREAM_MODE=mock or PAYMENTS_MODE=mock.";
  }
  if (!data.APP_URL.startsWith("https://")) {
    return "Refusing to start. APP_URL must be https in production.";
  }
  for (const key of ["SESSION_SECRET", "ENCRYPTION_KEY", "ADMIN_PASSWORD"] as const) {
    if (PLACEHOLDERS.has(data[key])) return `Refusing to start. ${key} is still a placeholder.`;
  }
  if (data.PAYMENTS_MODE === "nowpayments") {
    if (!data.NOWPAYMENTS_API_KEY || !data.NOWPAYMENTS_IPN_SECRET) {
      return "Refusing to start. Set NOWPAYMENTS_API_KEY and NOWPAYMENTS_IPN_SECRET.";
    }
    if (PLACEHOLDERS.has(data.NOWPAYMENTS_API_KEY) || PLACEHOLDERS.has(data.NOWPAYMENTS_IPN_SECRET)) {
      return "Refusing to start. NOWPayments credentials are still placeholders.";
    }
  }
  for (const key of ["TURNSTILE_SITE_KEY", "NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"] as const) {
    if (PLACEHOLDERS.has(data[key])) return `Refusing to start. ${key} is missing or still a test key.`;
  }
  return null;
}

export function validateEnv() {
  if (process.env.VITEST || process.env.NEXT_PHASE === "phase-production-build" || process.env.npm_lifecycle_event === "build") return;
  if (process.env.NODE_ENV !== "production") return;
  const message = productionEnvError(process.env);
  if (message) throw new Error(message);
}

export function devMockAllowed() {
  if (process.env.NODE_ENV === "production") return false;
  return process.env.NODE_ENV === "development" || Boolean(process.env.VITEST) || process.env.NODE_ENV === "test";
}

export function upstreamIsMock() {
  return devMockAllowed() && process.env.UPSTREAM_MODE === "mock";
}

export function upstreamIsLive() {
  return !upstreamIsMock();
}

export function paymentsAreMock() {
  return devMockAllowed() && process.env.PAYMENTS_MODE === "mock";
}

export function cookiesAreSecure() {
  return (process.env.APP_URL ?? "").startsWith("https://");
}
