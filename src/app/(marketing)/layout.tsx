import { Suspense } from "react";
import { SiteFrame } from "@/components/site-frame";
import { RefCapture } from "@/components/welcome-key";
import { getSessionUser } from "@/lib/session";


export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  return (
    <SiteFrame signedIn={Boolean(user)}>
      <Suspense fallback={null}><RefCapture /></Suspense>
      {children}
    </SiteFrame>
  );
}
