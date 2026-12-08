import Image from "next/image";
import { cn } from "@/lib/cn";

export function Logo({ className, markOnly = false }: { className?: string; markOnly?: boolean; tone?: "violet" | "amber" }) {
  return (
    <span className={cn("inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm font-semibold tracking-tight text-foreground", className)}>
      <Image src="/apiproton-mark.svg" width={26} height={26} alt={markOnly ? 'Apiproton' : ''} unoptimized className="shrink-0" />
      {!markOnly && <span>Apiproton</span>}
    </span>
  );
}
