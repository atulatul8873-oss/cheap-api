import { prisma } from "@/lib/db";
import { requestIp } from "@/lib/guard";
import { log } from "@/lib/log";

export async function recordAudit(actorId: string, action: string, target?: string, detail?: string) {
  const ip = await requestIp().catch(() => "");
  await prisma.auditLog.create({
    data: { actorId, action, target: target ?? null, detail: detail?.slice(0, 500) ?? null, ip: ip || null },
  });
  log("info", "admin-action", { action, target: target ?? null });
}
