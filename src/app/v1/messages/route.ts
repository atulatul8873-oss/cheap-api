import { handleProxy } from "@/lib/proxy/handler";

export async function POST(request: Request) {
  return handleProxy({ request, endpoint: "messages" });
}

export async function OPTIONS(request: Request) {
  return handleProxy({ request, endpoint: "messages" });
}
