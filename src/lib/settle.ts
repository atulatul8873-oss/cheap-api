import { cacheRate, microsForUsage, type TokenPrices, type Usage } from "@/lib/billing";
import { newId, runBatch } from "@/lib/atomic";
import { prisma } from "@/lib/db";

export class SettleError extends Error {
  constructor(public code: "insufficient" | "limit") {
    super(code);
  }
}

export class ReserveError extends Error {
  constructor(public code: "insufficient" | "limit") {
    super(code);
  }
}

export type SettleInput = {
  userId: string;
  apiKeyId?: string | null;
  model: string;
  endpoint: string;
  status: number;
  usage: Usage;
  prices: TokenPrices;
  latencyMs: number;
  ttftMs?: number | null;
  error?: string | null;
  /** Credits already held for this request before the upstream call. */
  reserved?: number;
};

const utf8 = new TextEncoder();

/**
 * A true upper bound on one request's cost, in micro-dollars.
 *
 * A token is always at least one UTF-8 byte, so the serialized body's byte
 * length bounds the input token count for every language. The output is
 * bounded by the max_tokens value the proxy enforces upstream. The input side
 * is priced at the highest of the three input rates so a cache price set above
 * the plain input price cannot slip past the hold.
 */
export function estimateMaxCredits(prices: TokenPrices, bodyText: string, maxOutputTokens: number): number {
  const inputTokens = Math.max(1, utf8.encode(bodyText).length);
  const inputRate = Math.max(
    prices.inputPricePerM,
    cacheRate(prices.cacheReadPricePerM, prices.inputPricePerM),
    cacheRate(prices.cacheWritePricePerM, prices.inputPricePerM),
  );
  const outputTokens = Math.max(0, Math.round(maxOutputTokens));
  const raw = inputTokens * inputRate + outputTokens * prices.outputPricePerM;
  if (!Number.isFinite(raw) || raw <= 0) return 0;
  return Math.ceil(raw);
}

/**
 * Holds `amount` credits before the upstream call. The balance never drops below
 * zero and two concurrent requests cannot both hold the same credits.
 */
export async function reserveCredits(input: { userId: string; apiKeyId?: string | null; amount: number }): Promise<void> {
  const amount = Math.max(0, Math.round(input.amount));
  if (amount <= 0) return;
  const statements = [
    {
      sql: `UPDATE "User" SET "balanceCredits" = CASE WHEN "banned" = 0 AND "balanceCredits" >= ? THEN "balanceCredits" - ? ELSE NULL END WHERE "id" = ?`,
      params: [amount, amount, input.userId],
    },
  ];
  if (input.apiKeyId) {
    statements.push({
      sql: `UPDATE "ApiKey" SET "spentCredits" = CASE WHEN "spendLimitCredits" IS NULL OR "spentCredits" + ? <= "spendLimitCredits" THEN "spentCredits" ELSE NULL END WHERE "id" = ?`,
      params: [amount, input.apiKeyId],
    });
  }
  try {
    await runBatch(statements);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes("User.balanceCredits")) throw new ReserveError("insufficient");
    if (message.includes("ApiKey.spentCredits")) throw new ReserveError("limit");
    throw error;
  }
}

/** Returns held credits when the upstream call never produced a billable response. */
export async function releaseCredits(userId: string, amount: number): Promise<void> {
  const credits = Math.max(0, Math.round(amount));
  if (credits <= 0) return;
  await runBatch([
    {
      sql: `UPDATE "User" SET "balanceCredits" = "balanceCredits" + ? WHERE "id" = ?`,
      params: [credits, userId],
    },
  ]);
}

export async function settleRequest(input: SettleInput): Promise<{ cost: number }> {
  const cost = microsForUsage(input.usage, input.prices);
  const reserved = Math.max(0, Math.round(input.reserved ?? 0));
  const now = Date.now();
  const logValues = {
    userId: input.userId,
    apiKeyId: input.apiKeyId ?? null,
    model: input.model,
    endpoint: input.endpoint,
    status: input.status,
    inputTokens: input.usage.inputTokens,
    outputTokens: input.usage.outputTokens,
    cacheReadTokens: input.usage.cacheReadTokens,
    cacheWriteTokens: input.usage.cacheWriteTokens,
    costCredits: cost,
    latencyMs: input.latencyMs,
    ttftMs: input.ttftMs ?? null,
    error: input.error ?? null,
  };

  const statements = [];
  if (reserved > 0) {
    // Credits were held up front. Charge the difference and clamp at zero so a
    // response that ran longer than estimated can never push the balance negative.
    statements.push({
      sql: `UPDATE "User" SET "balanceCredits" = MAX(0, "balanceCredits" - ?) WHERE "id" = ?`,
      params: [cost - reserved, input.userId],
    });
  } else if (cost > 0) {
    statements.push({
      sql: `UPDATE "User" SET "balanceCredits" = CASE WHEN "banned" = 0 AND "balanceCredits" >= ? THEN "balanceCredits" - ? ELSE NULL END WHERE "id" = ?`,
      params: [cost, cost, input.userId],
    });
  }
  if (input.apiKeyId) {
    if (reserved > 0) {
      statements.push({
        sql: `UPDATE "ApiKey" SET "spentCredits" = "spentCredits" + ?, "lastUsedAt" = ? WHERE "id" = ?`,
        params: [cost, now, input.apiKeyId],
      });
    } else if (cost > 0) {
      statements.push({
        sql: `UPDATE "ApiKey" SET "spentCredits" = CASE WHEN "spendLimitCredits" IS NULL OR "spentCredits" <= "spendLimitCredits" - ? THEN "spentCredits" + ? ELSE NULL END, "lastUsedAt" = ? WHERE "id" = ?`,
        params: [cost, cost, now, input.apiKeyId],
      });
    } else {
      statements.push({ sql: `UPDATE "ApiKey" SET "lastUsedAt" = ? WHERE "id" = ?`, params: [now, input.apiKeyId] });
    }
  }
  statements.push({
    sql: `INSERT INTO "RequestLog" ("id","userId","apiKeyId","model","endpoint","status","inputTokens","outputTokens","cacheReadTokens","cacheWriteTokens","costCredits","latencyMs","ttftMs","error","createdAt") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    params: [
      newId(),
      logValues.userId,
      logValues.apiKeyId,
      logValues.model,
      logValues.endpoint,
      logValues.status,
      logValues.inputTokens,
      logValues.outputTokens,
      logValues.cacheReadTokens,
      logValues.cacheWriteTokens,
      logValues.costCredits,
      logValues.latencyMs,
      logValues.ttftMs,
      logValues.error,
      now,
    ],
  });

  try {
    await runBatch(statements);
    return { cost };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    let failure: SettleError | null = null;
    if (message.includes("User.balanceCredits")) failure = new SettleError("insufficient");
    else if (message.includes("ApiKey.spentCredits")) failure = new SettleError("limit");
    if (!failure) throw error;
    await prisma.requestLog.create({
      data: {
        ...logValues,
        costCredits: 0,
        status: failure.code === "insufficient" ? 402 : 403,
        error: failure.code === "insufficient" ? "Insufficient balance" : "Spend limit reached",
      },
    });
    throw failure;
  }
}
