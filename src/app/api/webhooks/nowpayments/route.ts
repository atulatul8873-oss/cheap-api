import { processIpn } from "@/lib/payments";
import { hitRateLimit } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (await hitRateLimit(`webhook:nowpayments:${forwarded}`, 60, 60_000)) {
    return Response.json({ error: "Too many requests" }, { status: 429 });
  }
  const raw = await request.text();
  const signature = request.headers.get("x-nowpayments-sig");
  const result = await processIpn(raw, signature);
  return Response.json(result.body, { status: result.status });
}
