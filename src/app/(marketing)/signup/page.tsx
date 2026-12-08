import {privateMetadata} from '@/lib/seo';
import { Suspense } from "react";
import { AuthStage } from "@/components/auth-field";
import { SignupForm } from "@/components/auth-forms";
import { recaptchaSiteKey } from "@/lib/recaptcha";

export const metadata = { ...privateMetadata, title: "Create account" };

export default function SignupPage() {
  return (
    <AuthStage>
      <Suspense fallback={<p className="text-center text-sm text-muted">Loading...</p>}>
        <SignupForm siteKey={recaptchaSiteKey()} />
      </Suspense>
    </AuthStage>
  );
}
