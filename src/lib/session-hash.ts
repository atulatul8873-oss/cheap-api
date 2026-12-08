import { createHash } from "node:crypto";

function sessionSecret(): string {
  return process.env.SESSION_SECRET || "dev-only-change-this-session-secret";
}

export function hashSessionToken(token: string): string {
  return createHash("sha256").update(`${sessionSecret()}:${token}`).digest("hex");
}
