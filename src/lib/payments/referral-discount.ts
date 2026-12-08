export const REFERRAL_DISCOUNT_PERCENT = 5;
export function topupQuote(amountUsd: number, referred: boolean) {
  const cents = Math.round(amountUsd * 100);
  const discountCents = referred ? Math.round(cents * REFERRAL_DISCOUNT_PERCENT / 100) : 0;
  return {creditUsd:cents / 100,payUsd:(cents-discountCents) / 100,discountUsd:discountCents / 100};
}
