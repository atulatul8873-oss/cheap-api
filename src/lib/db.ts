import { PrismaD1 } from "@prisma/adapter-d1";
import { PrismaClient } from "@prisma/client";

// Cloudflare (OpenNext) stores the request context on globalThis under this symbol.
// Reading it directly avoids importing Cloudflare-only code into local tests and Node runs.
const cloudflareContextSymbol = Symbol.for("__cloudflare-context__");

/** The D1 database binding when running on Cloudflare Workers, otherwise null. */
function workerContext() {
  return (globalThis as unknown as Record<symbol, { env?: { DB?: D1Database }; ctx?: { waitUntil(promise: Promise<unknown>): void } } | undefined>)[cloudflareContextSymbol];
}

export function d1Binding(): D1Database | null {
  return workerContext()?.env?.DB ?? null;
}

export function keepAlive(work: Promise<unknown>) {
  workerContext()?.ctx?.waitUntil(work);
}

const workerClients = new WeakMap<object, PrismaClient>();
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function client(): PrismaClient {
  const context = workerContext();
  const db = context?.env?.DB;
  if (context && db) {
    // Cloudflare: Prisma talks to D1 through the D1 adapter.
    // Note: the adapter does not support interactive transactions, so money changes use runBatch() in lib/atomic.ts.
    // A D1 binding belongs to the current Worker request. Never cache a client
    // holding it globally: later requests may otherwise hang on stale I/O.
    let requestClient = workerClients.get(context);
    if (!requestClient) {
      requestClient = new PrismaClient({ adapter: new PrismaD1(db) });
      workerClients.set(context,requestClient);
    }
    return requestClient;
  }
  // Local development, tests, and Docker: the SQLite or Postgres file from DATABASE_URL.
  if (!globalForPrisma.prisma) globalForPrisma.prisma = new PrismaClient();
  return globalForPrisma.prisma;
}

// Resolves the right client on each call, so the same `prisma` import works in every environment.
export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const current = client();
    const value = Reflect.get(current, property, current);
    return typeof value === "function" ? value.bind(current) : value;
  },
});
