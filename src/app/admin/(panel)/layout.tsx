import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin-shell";
import { adminBasePath } from "@/lib/admin-path";
import { requireAdmin } from "@/lib/guard";


export default async function AdminPanelLayout({ children }: { children: ReactNode }) {
  const admin = await requireAdmin();
  return (
    <AdminShell base={adminBasePath()} email={admin.email} name={admin.name}>
      {children}
    </AdminShell>
  );
}
