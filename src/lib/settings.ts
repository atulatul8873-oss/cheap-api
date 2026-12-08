import type { Prisma } from "@prisma/client";
import { cache } from "react";
import { prisma } from "@/lib/db";
import { SETTING_DEFAULTS, type SettingKey } from "@/lib/setting-defaults";

export type SiteSettings = {
  referralCommissionPercent: number;
  minTopupUsd: number;
  supportEmail: string;
  siteName: string;
};

export { SETTING_DEFAULTS };

type Reader = Prisma.TransactionClient | typeof prisma;

export const getSettings = cache(async function getSettings(db: Reader = prisma): Promise<SiteSettings> {
  const rows = await db.setting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const read = (key: SettingKey) => map.get(key) ?? SETTING_DEFAULTS[key];
  return {
    referralCommissionPercent: numberSetting(read("referralCommissionPercent"), 5),
    minTopupUsd: numberSetting(read("minTopupUsd"), 5),
    supportEmail: read("supportEmail"),
    siteName: read("siteName"),
  };
});

function numberSetting(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}
