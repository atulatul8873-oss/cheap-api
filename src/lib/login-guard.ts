import { hitRateLimit, isRateLimited } from "@/lib/rate-limit";

const WINDOW_MS = 15 * 60 * 1000;
const IP_LIMIT = 20;
const EMAIL_LIMIT = 5;

function ipBucket(ip: string) {
  return `login-fail-ip:${ip}`;
}

function emailBucket(email: string) {
  return `login-fail-email:${email}`;
}

export async function loginIsBlocked(ip: string, email: string): Promise<boolean> {
  const [ipBlocked, emailBlocked] = await Promise.all([
    isRateLimited(ipBucket(ip), IP_LIMIT, WINDOW_MS),
    isRateLimited(emailBucket(email), EMAIL_LIMIT, WINDOW_MS),
  ]);
  return ipBlocked || emailBlocked;
}

export async function noteLoginFailure(ip: string, email: string) {
  await hitRateLimit(ipBucket(ip), IP_LIMIT, WINDOW_MS);
  await hitRateLimit(emailBucket(email), EMAIL_LIMIT, WINDOW_MS);
}
