import {privateMetadata} from '@/lib/seo';
import Link from "next/link";
import { ForgotForm } from "@/components/forgot-form";
import { mailIsConfigured } from "@/lib/mail";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata = { ...privateMetadata, title: "Reset password" };

export default function ForgotPage() {
  if (!mailIsConfigured()) {
    return (
      <main className="mx-auto max-w-sm px-4 py-16">
        <h1 className="text-lg font-medium tracking-tight">Reset password</h1>
        <p className="mt-1 text-sm text-muted">
          Self-service reset links are unavailable on this deployment because email delivery is off.
          Contact support and an operator will reset the password for you.
        </p>
        <p className="mt-4 text-sm text-muted">
          <Link href="/login">Back to log in</Link>
        </p>
      </main>
    );
  }
  return <ForgotForm siteKey={turnstileSiteKey()} />;
}
