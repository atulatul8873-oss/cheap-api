import {privateMetadata} from '@/lib/seo';
import { Suspense } from "react";
import { AuthStage } from "@/components/auth-field";
import { LoginForm } from "@/components/auth-forms";
import { recaptchaSiteKey } from "@/lib/recaptcha";

export const metadata = { ...privateMetadata, title: "Log in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ banned?: string }> }) {
  const params = await searchParams;
  return (
    <AuthStage>
      <Suspense fallback={<p className="text-center text-sm text-muted">Loading...</p>}>
        <LoginForm banned={params.banned === "1"} siteKey={recaptchaSiteKey()} />
      </Suspense>
    </AuthStage>
  );
}
