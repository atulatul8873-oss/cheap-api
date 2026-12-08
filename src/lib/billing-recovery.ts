export const HOLD_EXPIRY_MS = 30 * 60_000;
export const EXPIRE_HOLDS_SQL = `UPDATE "BillingHold" SET "status"='reconcile',"reason"='expired_pending',"updatedAt"=? WHERE "status"='pending' AND "createdAt"<=?`;
