import { d1Binding, prisma } from "@/lib/db";

export type Statement = { sql: string; params?: (string | number | null)[] };

/**
 * Runs SQL statements as ONE all-or-nothing unit.
 * - On Cloudflare D1: uses D1 batch(), which rolls back everything if any statement fails.
 * - Locally (SQLite/Postgres): uses a Prisma transaction with the same SQL.
 * Returns the number of rows each statement changed, in the same order.
 *
 * Use `CASE ... ELSE NULL END` on a NOT NULL column to force a rollback when a guard fails.
 * Booleans are stored as 0/1. Use Date.now() (milliseconds) for date columns.
 */
export async function runBatch(statements: Statement[]): Promise<number[]> {
  const db = d1Binding();
  if (db) {
    const results = await db.batch(statements.map((s) => db.prepare(s.sql).bind(...(s.params ?? []))));
    return results.map((result: { meta?: { changes?: number } }) => result.meta?.changes ?? 0);
  }
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '');
  return prisma.$transaction(statements.map((s) => prisma.$executeRawUnsafe(pg ? postgresPlaceholders(s.sql) : s.sql, ...(s.params ?? [])))) as Promise<number[]>;
}

// The internal statements use `?` exclusively as bind placeholders.
export function postgresPlaceholders(sql: string) {
  let n = 0;
  return sql.replace(/\?/g, () => `$${++n}`);
}

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, "");
}
