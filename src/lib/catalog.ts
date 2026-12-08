import { cache } from "react";
import type { CatalogModel } from "@/components/model-catalog";
import { prisma } from "@/lib/db";

export const loadCatalog = cache(async function loadCatalog(): Promise<CatalogModel[]> {
  const models = await prisma.model.findMany({
    where: { enabled: true },
    orderBy: { publicName: "asc" },
    select: {id:true,publicName:true,freeForCustomers:true,inputPricePerM:true,outputPricePerM:true,cacheReadPricePerM:true,cacheWritePricePerM:true,officialInputPricePerM:true,officialOutputPricePerM:true,officialCacheReadPricePerM:true,officialCacheWritePricePerM:true},
  });
  return models.map((model) => ({
    id: model.id,
    publicName: model.publicName,
    freeForCustomers: model.freeForCustomers,
    input: model.freeForCustomers ? 0 : model.inputPricePerM,
    output: model.freeForCustomers ? 0 : model.outputPricePerM,
    cacheRead: model.freeForCustomers ? 0 : model.cacheReadPricePerM,
    cacheWrite: model.freeForCustomers ? 0 : model.cacheWritePricePerM,
    officialInput: model.officialInputPricePerM,
    officialOutput: model.officialOutputPricePerM,
    officialCacheRead: model.officialCacheReadPricePerM,
    officialCacheWrite: model.officialCacheWritePricePerM,
  }));
});

export function spendSeries(logs: { createdAt: Date; costCredits: number }[]) {
  const build = (days: number) => {
    const rows = Array.from({ length: days }, (_, index) => {
      const date = new Date();
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCDate(date.getUTCDate() - (days - 1 - index));
      return {
        key: date.toISOString().slice(0, 10),
        label: date.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }),
        credits: 0,
      };
    });
    const index = new Map(rows.map((row, position) => [row.key, position]));
    for (const log of logs) {
      const position = index.get(log.createdAt.toISOString().slice(0, 10));
      if (position != null) rows[position].credits += log.costCredits;
    }
    return rows.map(({ label, credits }) => ({ label, credits }));
  };
  return { "7": build(7), "14": build(14), "30": build(30) };
}
