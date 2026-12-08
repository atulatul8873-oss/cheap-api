import {ListPager} from '@/components/list-controls';
import {listWindow,type ListParams} from '@/lib/list-page';
import { ApiBaseUrls } from "@/components/api-base-urls";
import { KeysManager, type KeyRow } from "@/components/keys-manager";
import { currentTime } from "@/lib/clock";
import { prisma } from "@/lib/db";
import { formatUsd, formatUsdCost, formatWhen, maskKey, usdInput } from "@/lib/format";
import { appOrigin, requireUser } from "@/lib/guard";

export const metadata = { title: "API keys" };

export default async function KeysPage({searchParams}:{searchParams:Promise<ListParams>}) {
  const user = await requireUser();
  const params=await searchParams;
  const where={userId:user.id};
  const w=listWindow(params.page,await prisma.apiKey.count({where}));
  const [keys, models, origin] = await Promise.all([
    prisma.apiKey.findMany({where,orderBy:[{createdAt:'desc'},{id:'desc'}],skip:w.skip,take:w.take}),
    prisma.model.findMany({ where: { enabled: true }, orderBy: { publicName: "asc" }, select: { publicName: true } }),
    appOrigin(),
  ]);
  const rows: KeyRow[] = keys.map((key) => {
    const expired = Boolean(key.expiresAt && key.expiresAt.getTime() <= currentTime());
    const limited = key.spendLimitCredits != null && key.spentCredits >= key.spendLimitCredits;
    const status = key.revoked ? "Revoked" : expired ? "Expired" : limited ? "Limit reached" : "Active";
    return {
      id: key.id,
      name: key.name,
      masked: maskKey(key.prefix, key.last4),
      status,
      spent: formatUsdCost(key.spentCredits),
      limit: key.spendLimitCredits == null ? "No limit" : formatUsd(key.spendLimitCredits),
      expires: key.expiresAt ? formatWhen(key.expiresAt) : "Never",
      lastUsed: formatWhen(key.lastUsedAt),
      spendLimit: key.spendLimitCredits == null ? "" : usdInput(key.spendLimitCredits),
      expiresAt: key.expiresAt ? toLocalInput(key.expiresAt) : "",
      allowedModels: parseModels(key.allowedModels),
    };
  });
  return (
    <div>
      <h1 className="mb-4 text-lg font-medium tracking-tight">API keys</h1>
      <ApiBaseUrls fallbackOrigin={origin} />
      <KeysManager keys={rows} models={models.map((model) => model.publicName)} />
      <ListPager path={'/keys'} window={w}/>
    </div>
  );
}

function parseModels(value: string) {
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function toLocalInput(date: Date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}
