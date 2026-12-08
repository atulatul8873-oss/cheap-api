import {privateMetadata} from '@/lib/seo';
export const metadata=privateMetadata;
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { adminRouteDecision } from "@/lib/admin-access";
import { getAdminUser, getSessionUser } from "@/lib/session";


export default async function AdminRootLayout({ children }: { children: ReactNode }) {
  const [admin, customer] = await Promise.all([getAdminUser(), getSessionUser()]);
  if (adminRouteDecision({ admin, customer }) === "not-found") notFound();
  return <div className="min-h-screen bg-background text-foreground">{children}</div>;
}
