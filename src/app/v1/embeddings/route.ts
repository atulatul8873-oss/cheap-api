import { handleProxy } from "@/lib/proxy/handler";

export function POST(request: Request) {
  return handleProxy({ request, endpoint: "embeddings" });
}

export function OPTIONS(request: Request) {
  return handleProxy({ request, endpoint: "embeddings" });
}
