// D1 uses a transaction for the whole batch. A fresh tag scopes every write
// to rows won by this run, so concurrent workers cannot charge twice.
export function autoApproveStatements(now: number, tag: string) {
  return [
    { sql: `UPDATE "BillingHold" SET "status"='settled', "settledCredits"="reservedCredits", "updatedAt"=?, "resolutionReason"='Automatic approval at reserved amount', "transitionId"=? WHERE "id" IN (SELECT "id" FROM "BillingHold" WHERE "status"='reconcile' ORDER BY "createdAt","id" LIMIT 100) AND "status"='reconcile'`, params: [now, tag] },
    { sql: `UPDATE "ApiKey" SET "spentCredits"="spentCredits" + (SELECT SUM(h."reservedCredits") FROM "BillingHold" h WHERE h."transitionId"=? AND h."apiKeyId"="ApiKey"."id") WHERE "id" IN (SELECT "apiKeyId" FROM "BillingHold" WHERE "transitionId"=?)`, params: [tag, tag] },
    { sql: `INSERT INTO "RequestLog" ("id","userId","apiKeyId","model","endpoint","status","costCredits","error","createdAt") SELECT "id","userId","apiKeyId","model","endpoint",409,"reservedCredits",'Auto-approved reservation; token usage unavailable or unverified',? FROM "BillingHold" WHERE "transitionId"=?`, params: [now, tag] },
  ];
}
