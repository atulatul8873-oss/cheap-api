import { handleProxy } from "@/lib/proxy/handler";

export function GET(request: Request) {
  return handleProxy({ request, endpoint: "models" });
}

export function OPTIONS(request: Request) {
  return handleProxy({ request, endpoint: "models" });
}
