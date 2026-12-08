import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin-login-form";
import { AuthStage } from "@/components/auth-field";
import { adminHref } from "@/lib/admin-path";
import { getAdminUser } from "@/lib/session";
import { turnstileSiteKey } from "@/lib/turnstile";

export const metadata = { title: "Operator sign-in" };

export default async function AdminLoginPage() {
  const admin = await getAdminUser();
  if (admin) redirect(adminHref("/"));
  return (
    <AuthStage fill>
      <AdminLoginForm siteKey={turnstileSiteKey()} />
    </AuthStage>
  );
}
