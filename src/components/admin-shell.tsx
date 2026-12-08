"use client";

import {
  Cable,
  Gift,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageCircle,
  Settings,
  Ticket,
  Users,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { adminLogoutAction } from "@/server/auth";
import { cn } from "@/lib/cn";

const items = [
  { href: "", label: "Dashboard", icon: LayoutDashboard },
  { href: "/users", label: "Users", icon: Users },
  { href: "/providers", label: "Providers & models", icon: Cable },
  { href: "/payments", label: "Payments", icon: Wallet },
  { href: "/billing", label: "Billing holds", icon: Wallet },
  { href: "/promos", label: "Promo codes", icon: Gift },
  { href: "/referrals", label: "Referrals", icon: Users },
  { href: "/tickets", label: "Support tickets", icon: Ticket },
  { href: "/support-contact", label: "Support contact", icon: MessageCircle },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AdminShell({
  base,
  email,
  name,
  children,
}: {
  base: string;
  email: string;
  name: string;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-screen">
      {open ? <button className="fixed inset-0 z-30 bg-black/60 lg:hidden" aria-label="Close menu" onClick={() => setOpen(false)} /> : null}
      <aside className={cn("fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-border bg-sidebar transition-transform", open ? "translate-x-0" : "-translate-x-full lg:translate-x-0")}>
        <div className="flex h-14 items-center justify-between px-4">
          <Link href={base} prefetch className="flex min-w-0 items-center gap-2">
            <Logo />
          </Link>
          <button className="lg:hidden" onClick={() => setOpen(false)} aria-label="Close sidebar"><X className="size-4" /></button>
        </div>
        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 pb-4">
          {items.map((item) => {
            const href = `${base}${item.href}`;
            const active = item.href === "" ? pathname === base || pathname === "/admin" : pathname === href || pathname.startsWith(`${href}/`) || pathname === `/admin${item.href}` || pathname.startsWith(`/admin${item.href}/`);
            const Icon = item.icon;
            return (
              <Link key={item.label} href={href} prefetch onClick={() => setOpen(false)} className={cn("flex h-8 items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-foreground/5 hover:text-foreground", active && "bg-foreground/10 text-foreground")}>
                <Icon className="size-4 shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <form action={adminLogoutAction} className="m-3">
          <button className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm text-muted hover:bg-foreground/5 hover:text-foreground" type="submit">
            <LogOut className="size-4" /> Log out
          </button>
        </form>
      </aside>
      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b border-border bg-background px-4">
          <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu className="size-5" /></button>
          <p className="text-sm text-muted">Operator</p>
          <p className="ml-auto truncate text-sm">{name}<span className="hidden text-muted sm:inline"> · {email}</span></p>
        </header>
        <main className="px-4 py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
