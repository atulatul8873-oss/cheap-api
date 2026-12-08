import { newId, postgresPlaceholders, runBatch, type Statement } from "@/lib/atomic";
import { d1Binding, prisma } from "@/lib/db";
import { cacheRate, type TokenPrices, type Usage } from "@/lib/billing";

import { EXPIRE_HOLDS_SQL, HOLD_EXPIRY_MS } from "./billing-recovery";

export const MAX_CREDITS = 2_147_483_647;
export type Bounds = { inputTokens: number; outputTokens: number; provider?: string; upstreamModel?: string; stream?: boolean; freeForCustomers?: boolean };
type Hold = { id: string; userId: string; apiKeyId: string; model: string; endpoint: string; reservedCredits: number; priceSnapshot: string; requestBounds: string | null; status: string; reason: string | null };

async function rows<T>(sql: string, ...args: (string | number)[]): Promise<T[]> {
  const db = d1Binding();
  if (db) return (await db.prepare(sql).bind(...args).all<T>()).results;
  return prisma.$queryRawUnsafe<T[]>(/^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '') ? postgresPlaceholders(sql) : sql, ...args);
}

export class HoldDeclined extends Error {}
export async function reserveBillingHold(input: {
  id?: string; userId: string; apiKeyId: string; model: string; endpoint: string;
  reservedCredits: number; prices: TokenPrices; bounds?: Bounds; freeForCustomers?: boolean; modelId?: string;
}): Promise<string> {
  const amount = input.reservedCredits;
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > MAX_CREDITS) throw new Error("Invalid reservation");
  if (Object.values(input.prices).some((x) => x !== null && (!Number.isFinite(x) || x < 0))) throw new Error("Invalid price");
  const id = input.id ?? newId();
  const now = Date.now();
  const token = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '') && !d1Binding();
  const expiry = pg ? `k."expiresAt">(to_timestamp(?::double precision/1000) AT TIME ZONE 'UTC')` : `CASE WHEN typeof(k."expiresAt") IN ('integer','real') THEN k."expiresAt" ELSE unixepoch(k."expiresAt")*1000 END > ?`;
  // PostgreSQL locks the account before checking its balance and the key before checking holds.
  const lock: Statement[] = pg ? [
    {sql:`UPDATE "User" SET "balanceCredits"="balanceCredits" WHERE "id"=?`,params:[input.userId]},
    {sql:`UPDATE "ApiKey" SET "spentCredits"="spentCredits" WHERE "id"=? AND "userId"=?`,params:[input.apiKeyId,input.userId]},
  ] : [];
  const isFree = input.freeForCustomers === true;
  if (!isFree && amount === 0) throw new HoldDeclined('Paid requests require a positive reservation.');
  if (isFree && (!input.modelId || !input.bounds || amount !== 0 || Object.values(input.prices).some(price => price !== 0))) throw new Error('Free requests must carry zero prices');
  const changes = await runBatch([...lock,
    { sql: `INSERT INTO "BillingHold" ("id","userId","apiKeyId","model","endpoint","reservedCredits","priceSnapshot","requestBounds","status","createdAt","updatedAt","transitionId")
      SELECT ?,u."id",k."id",?,?,?,?,?,'pending',?,?,?
      FROM "User" u JOIN "ApiKey" k ON k."userId"=u."id"
      WHERE u."id"=? AND NOT u."banned" AND u."balanceCredits">=? AND k."id"=? AND NOT k."revoked"
      AND (k."expiresAt" IS NULL OR ${expiry})
      AND (?=1 OR k."spentCredits" + COALESCE((SELECT SUM(h."reservedCredits") FROM "BillingHold" h WHERE h."apiKeyId"=k."id" AND h."status" IN ('pending','reconcile')),0) + ? <= COALESCE(k."spendLimitCredits",?))
      AND (?=0 OR EXISTS (SELECT 1 FROM "Model" m WHERE m."id"=? AND m."publicName"=? AND m."enabled" AND m."freeForCustomers"))`,
      params: [id,input.model,input.endpoint,amount,JSON.stringify(input.prices),input.bounds ? JSON.stringify({...input.bounds,freeForCustomers:isFree}) : null,now,now,token,input.userId,amount,input.apiKeyId,now,isFree?1:0,amount,MAX_CREDITS,isFree?1:0,input.modelId ?? null,input.model] },
    { sql: `UPDATE "User" SET "balanceCredits"="balanceCredits"-? WHERE "id"=(SELECT "userId" FROM "BillingHold" WHERE "id"=? AND "transitionId"=?)`, params: [amount,id,token] },
  ]);
  if (changes[lock.length] !== 1) throw new HoldDeclined("Insufficient available balance or key spending limit, or inactive key.");
  return id;
}

export async function flagBillingHold(id: string, reason: string): Promise<void> {
  await runBatch([{ sql: `UPDATE "BillingHold" SET "status"='reconcile',"reason"=?,"updatedAt"=? WHERE "id"=? AND "status"='pending'`, params: [reason,Date.now(),id] }]);
}

export async function recoverBillingHolds(now = Date.now()): Promise<number> {
  const [count] = await runBatch([{ sql: EXPIRE_HOLDS_SQL, params: [now,now-HOLD_EXPIRY_MS] }]);
  return count;
}

function unresolvedFilter(query: string) {
  const q = query.toLowerCase();
  const args = q ? [q,q,q,q,q] : [];
  const sql = `"status" IN ('pending','reconcile')` + (q ? ` AND (instr(lower("id"),?)>0 OR instr(lower("userId"),?)>0 OR instr(lower("model"),?)>0 OR instr(lower(coalesce("reason",'')),?)>0 OR instr(lower("status"),?)>0)` : '');
  return {sql: /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '') ? sql.replaceAll('instr(', 'strpos(') : sql,args};
}

export async function countUnresolvedHolds(query: string) {
  const {sql,args}=unresolvedFilter(query);
  return Number((await rows<{total:number}>(`SELECT count(*) AS total FROM "BillingHold" WHERE ${sql}`,...args))[0]?.total ?? 0);
}

export async function listUnresolvedHolds(query='', skip=0, take=20) {
  const {sql,args}=unresolvedFilter(query);
  return rows<Hold>(`SELECT "id","userId","apiKeyId","model","endpoint","reservedCredits","status","priceSnapshot","requestBounds","reason" FROM "BillingHold" WHERE ${sql} ORDER BY CASE WHEN "status"='reconcile' THEN 0 ELSE 1 END,"createdAt" ASC,"id" ASC LIMIT ? OFFSET ?`,...args,take,skip);
}

export async function customerHolds(userId: string, filter: {since:number; key?:string; model?:string}) {
  const clauses = ['"userId"=?','"createdAt">=?',`"status" IN ('pending','reconcile')`];
  const args: (string | number)[] = [userId,filter.since];
  if (filter.key) { clauses.push('"apiKeyId"=?'); args.push(filter.key); }
  if (filter.model) { clauses.push('"model"=?'); args.push(filter.model); }
  const holds = await rows<{id:string;model:string;status:string;reservedCredits:number;createdAt:number}>(`SELECT "id","model","status","reservedCredits","createdAt" FROM "BillingHold" WHERE ${clauses.join(' AND ')} ORDER BY "createdAt" DESC LIMIT 25`,...args);
  return holds.map(h => ({...h,createdAt:Number(h.createdAt),reservedCredits:Number(h.reservedCredits)}));
}

async function getHold(id: string): Promise<Hold | undefined> {
  return (await rows<Hold>(`SELECT "id","userId","apiKeyId","model","endpoint","reservedCredits","priceSnapshot","requestBounds","status","reason" FROM "BillingHold" WHERE "id"=?`,id))[0];
}

type Completion = { usage: Usage | null; status: number; latencyMs: number; ttftMs: number | null; reason?: string; signal?: AbortSignal; note?: string; completedReply?: boolean };

export async function releaseUnsentBillingHold(id: string, reason = 'Upstream request was not dispatched; reservation returned') {
  const hold = await getHold(id);
  if (!hold || hold.status !== 'pending') return false;
  return closeHold(hold,'pending',0,{usage:null,status:502,latencyMs:0,ttftMs:null,reason});
}
export async function closeFailedFreeHold(id: string, status: number, reason: string) {
  const hold = await getHold(id);
  if (!hold || hold.status !== 'pending' || Number(hold.reservedCredits) !== 0 || JSON.parse(hold.requestBounds ?? 'null')?.freeForCustomers !== true || !Object.values(JSON.parse(hold.priceSnapshot)).every(p => p === 0)) return false;
  return closeHold(hold,'pending',0,{usage:null,status,latencyMs:0,ttftMs:null,reason:`Free model; ${reason}`});
}

function validNumbers(usage: Usage) {
  return Object.values(usage).every(n => Number.isSafeInteger(n) && n >= 0 && n <= MAX_CREDITS);
}
export async function completeBillingHold(id: string, result: Completion): Promise<boolean> {
  const hold = await getHold(id);
  if (!hold || hold.status !== "pending") return false;
  const { usage } = result;
  const bounds = hold.requestBounds ? JSON.parse(hold.requestBounds) as Bounds : null;
  const p = JSON.parse(hold.priceSnapshot) as TokenPrices;
  const freeSnapshot = bounds?.freeForCustomers === true && Number(hold.reservedCredits) === 0 && Object.values(p).every(price => price === 0);
  if ((!usage || !validNumbers(usage)) && result.completedReply && result.status === 200 && !result.reason && !result.signal?.aborted) {
    return closeHold(hold,'pending',Number(hold.reservedCredits),{...result,usage:null,note:freeSnapshot ? 'Free model; token usage unavailable or unverified' : 'Completed reply; reserved charge; token usage unverified'});
  }
  if (!usage || !validNumbers(usage) || result.reason || result.signal?.aborted) {
    await flagBillingHold(id,result.reason ?? (result.signal?.aborted ? 'client_disconnected' : "invalid_or_missing_usage"));
    return false;
  }
  const raw = usage.inputTokens*p.inputPricePerM + usage.outputTokens*p.outputPricePerM + usage.cacheReadTokens*cacheRate(p.cacheReadPricePerM,p.inputPricePerM) + usage.cacheWriteTokens*cacheRate(p.cacheWritePricePerM,p.inputPricePerM);
  // Even a tiny successful paid reply costs at least one micro-dollar.
  const cost = freeSnapshot || Number(hold.reservedCredits) === 0 ? Math.round(raw) : Math.max(1, Math.round(raw));
  const overrun = !!bounds && (usage.inputTokens+usage.cacheReadTokens+usage.cacheWriteTokens > bounds.inputTokens || usage.outputTokens > bounds.outputTokens);
  const free = freeSnapshot && cost === 0;
  if (overrun && !free && result.completedReply && result.status === 200 && Number.isSafeInteger(cost) && cost >= 0) {
    const reserved = Number(hold.reservedCredits);
    return closeHold(hold,'pending',Math.min(cost,reserved),{...result,note:cost>reserved ? 'Usage reported; charge capped at reservation' : 'Usage reported; provider exceeded requested token limits'});
  }
  if (!Number.isSafeInteger(cost) || cost < 0 || cost > Number(hold.reservedCredits) || (overrun && !free)) {
    await flagBillingHold(id,"usage_exceeds_reservation");
    return false;
  }
  if (result.signal?.aborted) { await flagBillingHold(id,'client_disconnected'); return false; }
  return closeHold(hold,"pending",cost,free ? {...result,note:overrun ? 'Free model; reported usage exceeds requested limits' : 'Free model'} : result);
}

export async function reconcileBillingHold(id: string, cost: number, operatorId: string, reason: string) {
  const hold = await getHold(id);
  if (!hold || hold.status !== "reconcile" || !reason.trim() || reason.length > 500 || !Number.isSafeInteger(cost) || cost < 0 || cost > Number(hold.reservedCredits)) return false;
  return closeHold(hold,"reconcile",cost,{usage:null,status:409,latencyMs:0,ttftMs:null}, { id:operatorId, reason:reason.trim() });
}

async function closeHold(hold: Hold, state: "pending" | "reconcile", cost: number, result: Completion, operator?: {id:string;reason:string}) {
  const now = Date.now();
  const token = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '') && !d1Binding();
  const date = pg ? '(to_timestamp(?::double precision/1000) AT TIME ZONE \'UTC\')' : '?';
  const authorized = operator ? `AND EXISTS (SELECT 1 FROM "User" WHERE "id"=? AND "role"='ADMIN' AND NOT "banned")` : "";
  const usage = result.usage;
  const batch: Statement[] = [
    { sql: `UPDATE "BillingHold" SET "status"='settled',"settledCredits"=?,"updatedAt"=?,"operatorId"=?,"resolutionReason"=?,"transitionId"=? WHERE "id"=? AND "status"=? ${authorized}`, params: [cost,now,operator?.id ?? null,operator?.reason ?? null,token,hold.id,state,...(operator ? [operator.id] : [])] },
    { sql: `UPDATE "User" SET "balanceCredits"=CASE WHEN "balanceCredits" + ? <= ? THEN "balanceCredits" + ? ELSE NULL END WHERE "id"=(SELECT "userId" FROM "BillingHold" WHERE "id"=? AND "transitionId"=?)`, params: [Number(hold.reservedCredits)-cost,MAX_CREDITS,Number(hold.reservedCredits)-cost,hold.id,token] },
    { sql: `UPDATE "ApiKey" SET "spentCredits"="spentCredits"+?,"lastUsedAt"=${date} WHERE "id"=(SELECT "apiKeyId" FROM "BillingHold" WHERE "id"=? AND "transitionId"=?)`,params:[cost,now,hold.id,token] },
    { sql: `INSERT INTO "RequestLog" ("id","userId","apiKeyId","model","endpoint","status","inputTokens","outputTokens","cacheReadTokens","cacheWriteTokens","costCredits","latencyMs","ttftMs","error","createdAt") SELECT "id","userId","apiKeyId","model","endpoint",?,?,?,?,?,?,?,?,?,${date} FROM "BillingHold" WHERE "id"=? AND "transitionId"=?`, params:[result.status,usage?.inputTokens ?? 0,usage?.outputTokens ?? 0,usage?.cacheReadTokens ?? 0,usage?.cacheWriteTokens ?? 0,cost,result.latencyMs,result.ttftMs,operator ? "Manual billing adjustment; token counts not verified" : result.reason ?? result.note ?? null,now,hold.id,token] },
  ];
  if (operator) batch.push({sql:`INSERT INTO "AuditLog" ("id","actorId","action","target","detail","createdAt") SELECT ?,?,'billing.reconcile',"id",?,${date} FROM "BillingHold" WHERE "id"=? AND "transitionId"=?`,params:[newId(),operator.id,JSON.stringify({cost,reason:operator.reason}),now,hold.id,token]});
  return (await runBatch(batch))[0] === 1;
}
