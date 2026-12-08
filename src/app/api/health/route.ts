import { prisma } from "@/lib/db";
import { upstreamIsMock } from "@/lib/env";
import { paymentMode } from "@/lib/payments";
import { log } from "@/lib/log";

export async function GET() {
  try {
    await prisma.user.count();
    return Response.json({
      ok: true,
      database: "up",
      upstream: upstreamIsMock() ? "local" : "live",
      payments: paymentMode(),
    });
  } catch (error) {
    log("error", "health-failed", { message: error instanceof Error ? error.message : "database" });
    return Response.json({ ok: false, database: "down" }, { status: 503 });
  }
}
