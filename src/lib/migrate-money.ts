import type { PrismaClient } from "@prisma/client";
import { MICROS_PER_USD } from "@/lib/money";

type Db = Pick<PrismaClient, "setting" | "$executeRaw">;

/** Scale stored credit integers into micro-dollars, once, using the old credits-per-dollar rate. */
export async function migrateMoneyToMicros(db: Db) {
  const rows = await db.setting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  if (map.get("moneyUnit") === "micros") return;

  const rate = Number(map.get("creditsPerUsd") || String(MICROS_PER_USD));
  const factor = Number.isFinite(rate) && rate > 0 ? MICROS_PER_USD / rate : 1;
  if (factor !== 1) {
    await db.$executeRaw`UPDATE "User" SET balanceCredits = CAST(ROUND(balanceCredits * ${factor}) AS INTEGER), referralBalance = CAST(ROUND(referralBalance * ${factor}) AS INTEGER), referralEarnedCredits = CAST(ROUND(referralEarnedCredits * ${factor}) AS INTEGER)`;
    await db.$executeRaw`UPDATE "ApiKey" SET spentCredits = CAST(ROUND(spentCredits * ${factor}) AS INTEGER), spendLimitCredits = CASE WHEN spendLimitCredits IS NULL THEN NULL ELSE CAST(ROUND(spendLimitCredits * ${factor}) AS INTEGER) END`;
    await db.$executeRaw`UPDATE "RequestLog" SET costCredits = CAST(ROUND(costCredits * ${factor}) AS INTEGER)`;
    await db.$executeRaw`UPDATE "Payment" SET credits = CAST(ROUND(credits * ${factor}) AS INTEGER), bonusCredits = CAST(ROUND(bonusCredits * ${factor}) AS INTEGER)`;
    await db.$executeRaw`UPDATE "PromoCode" SET value = ROUND(value * ${factor}) WHERE type = 'fixed'`;
  }

  const oldBonus = map.get("referralBonusCredits");
  if (oldBonus != null && !map.has("referralBonusUsd")) {
    const bonusUsd = Number(oldBonus) / (Number.isFinite(rate) && rate > 0 ? rate : MICROS_PER_USD);
    const value = Number.isFinite(bonusUsd) ? String(bonusUsd) : "1";
    await db.setting.upsert({ where: { key: "referralBonusUsd" }, update: { value }, create: { key: "referralBonusUsd", value } });
  }

  await db.setting.deleteMany({ where: { key: { in: ["creditsPerUsd", "unitName", "referralBonusCredits"] } } });
  await db.setting.upsert({ where: { key: "moneyUnit" }, update: { value: "micros" }, create: { key: "moneyUnit", value: "micros" } });
}
