import { prisma } from "@/lib/db";

export async function isRateLimited(bucket: string, limit: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  const count = await prisma.rateEvent.count({ where: { key: bucket, createdAt: { gte: since } } });
  return count >= limit;
}

export async function hitRateLimit(bucket: string, limit: number, windowMs: number): Promise<boolean> {
  const since = new Date(Date.now() - windowMs);
  await prisma.rateEvent.deleteMany({ where: { key: bucket, createdAt: { lt: since } } });
  const count = await prisma.rateEvent.count({ where: { key: bucket, createdAt: { gte: since } } });
  if (count >= limit) return true;
  await prisma.rateEvent.create({ data: { key: bucket } });
  return false;
}

export async function resetRateLimits() {
  await prisma.rateEvent.deleteMany();
}

export function perMinuteLimit(): number {
  const value = Number(process.env.RATE_LIMIT_PER_MINUTE ?? 60);
  return Number.isFinite(value) && value > 0 ? value : 60;
}
