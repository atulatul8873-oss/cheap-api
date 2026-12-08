"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { Button } from "@/components/ui/button";
import { claimReferralAction } from "@/server/money";

export function ReferralActions({ link, canClaim }: { link: string; canClaim: boolean }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <code className="font-mono text-sm">{link}</code>
        <CopyButton value={link} />
      </div>
      <Button disabled={!canClaim} onClick={async () => {
        const result = await claimReferralAction();
        setMessage(result.ok ? "Moved to your spending balance." : result.error);
        if (result.ok) router.refresh();
      }}>Move to balance</Button>
      {message ? <p className="text-sm text-muted">{message}</p> : null}
    </div>
  );
}
