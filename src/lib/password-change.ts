import { newId, runBatch } from '@/lib/atomic';

export function validNewPassword(password: unknown, min = 8): password is string {
  return typeof password === 'string' && password.length >= min && new TextEncoder().encode(password).length <= 72;
}

export async function assignTemporaryPassword(input: { actorId:string; userId:string; hash:string }) {
  const audit = newId();
  const pg = /^postgres(?:ql)?:/i.test(process.env.DATABASE_URL ?? '');
  const date = pg ? "(to_timestamp(?::double precision/1000) AT TIME ZONE 'UTC')" : '?';
  const guard = `EXISTS (SELECT 1 FROM "AuditLog" WHERE "id"=?)`;
  const [,changed] = await runBatch([
    {sql:`INSERT INTO "AuditLog" ("id","actorId","action","target","createdAt") SELECT ?,?,'user.password.temporary',u."id",${date} FROM "User" u WHERE u."id"=? AND u."role"='USER' AND EXISTS (SELECT 1 FROM "User" a WHERE a."id"=? AND a."role"='ADMIN' AND NOT a."banned")`,params:[audit,input.actorId,Date.now(),input.userId,input.actorId]},
    {sql:`UPDATE "User" SET "passwordHash"=?,"mustChangePassword"=true WHERE "id"=? AND "role"='USER' AND ${guard}`,params:[input.hash,input.userId,audit]},
    {sql:`DELETE FROM "Session" WHERE "userId"=? AND ${guard}`,params:[input.userId,audit]},
    {sql:`DELETE FROM "EmailToken" WHERE "userId"=? AND "purpose"='reset' AND ${guard}`,params:[input.userId,audit]},
  ]);
  return changed === 1;
}
