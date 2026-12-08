export const SETTING_DEFAULTS = {
  referralCommissionPercent: "5",
  minTopupUsd: "5",
  supportEmail: "support@cheapapi.local",
  siteName: "Apiproton",
} as const;

export type SettingKey = keyof typeof SETTING_DEFAULTS;
