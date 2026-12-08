import { discountPercent } from "@/lib/billing";
import { formatUsdRate } from "@/lib/format";

export function RatePrice({
  our,
  official,
  layout = "stack",
}: {
  our: number;
  official?: number;
  layout?: "stack" | "inline";
}) {
  const list = official ?? 0;
  const discounted = list > our;
  const saved = discounted ? list - our : 0;
  return (
    <span className={layout === "inline" ? "rate-price rate-price-inline" : "rate-price"}>
      <span className="rate-ours">{formatUsdRate(our)}</span>
      {discounted ? <s className="rate-official">{formatUsdRate(list)}</s> : null}
      {saved > 0 ? <span className="rate-save">You save {formatUsdRate(saved)}</span> : null}
    </span>
  );
}

export function SavePill({ our, official }: { our: number; official: number }) {
  const off = discountPercent(our, official);
  if (off <= 0) return null;
  return <span className="save-pill">-{off}%</span>;
}

export function bestDiscount(input: number, officialInput: number, output: number, officialOutput: number) {
  return Math.max(discountPercent(input, officialInput), discountPercent(output, officialOutput));
}
