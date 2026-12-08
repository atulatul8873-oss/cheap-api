import { AdminTotp } from "@/components/admin-totp";
import { SettingsAdmin } from "@/components/admin-panels";
import { prisma } from "@/lib/db";
import { requireAdmin } from "@/lib/guard";
import { SETTING_DEFAULTS } from "@/lib/setting-defaults";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const admin = await requireAdmin();
  const rows = await prisma.setting.findMany();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const values = Object.fromEntries((Object.keys(SETTING_DEFAULTS) as Array<keyof typeof SETTING_DEFAULTS>).map((key) => [key, map.get(key) ?? SETTING_DEFAULTS[key]])) as Record<keyof typeof SETTING_DEFAULTS, string>;
  return (
    <div>
      <h1 className="mb-1 text-lg font-medium tracking-tight">Settings</h1>
      <p className="mb-5 max-w-xl text-sm text-muted">referralCommissionPercent applies to a friend&apos;s top-ups. Referred customers get 5% off eligible top-ups. There is no fixed referral bonus. minTopupUsd is the minimum balance purchase.</p>
      <SettingsAdmin values={values} />
      <AdminTotp enabled={admin.totpEnabled} />
    </div>
  );
}
