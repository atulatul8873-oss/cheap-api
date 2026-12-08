export type TurnstileVerdict = "ok" | "missing" | "invalid";

/** Checks a Turnstile token with Cloudflare. The secret stays on the server. */
export async function verifyTurnstile(token: string, ip?: string): Promise<TurnstileVerdict> {
  const responseToken = token.trim();
  if (!responseToken) return "missing";
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return "invalid";
  try {
    const body = new URLSearchParams({ secret, response: responseToken });
    if (ip) body.set("remoteip", ip);
    const response = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body,
      signal: AbortSignal.timeout(8000),
    });
    const data = (await response.json()) as { success?: boolean };
    return data.success === true ? "ok" : "invalid";
  } catch {
    return "invalid";
  }
}

/** Read on each request so a restart picks up a new site key without a rebuild. */
export function turnstileSiteKey() {
  return process.env.TURNSTILE_SITE_KEY?.trim() || "";
}

export function turnstileError(verdict: TurnstileVerdict): string | null {
  if (verdict === "ok") return null;
  if (verdict === "missing") return "Complete the human check before continuing.";
  return "The human check failed. Try again.";
}
