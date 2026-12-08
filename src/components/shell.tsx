"use client";

import * as Dropdown from "@radix-ui/react-dropdown-menu";
import {
  BookOpen,
  Boxes,
  Gift,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  MessageSquare,
  Monitor,
  Moon,
  ScrollText,
  Sun,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { formatUsd, formatUsdCost, usdInput } from "@/lib/format";
import { logoutAction } from "@/server/auth";
import { setThemeAction } from "@/server/account";

export type ShellUser = {
  id: string;
  email: string;
  name: string;
  balanceCredits: number;
  theme: string;
};

const groups = [
  {
    label: "Main",
    items: [
      { href: "/overview", label: "Overview", icon: LayoutDashboard },
      { href: "/keys", label: "API keys", icon: KeyRound },
      { href: "/requests", label: "Requests", icon: ScrollText },
      { href: "/models", label: "Models", icon: Boxes },
    ],
  },
  { label: "Try it", items: [{ href: "/chat", label: "Chat", icon: MessageSquare }] },
  {
    label: "Account",
    items: [
      { href: "/topup", label: "Top up", icon: Wallet },
      { href: "/referrals", label: "Referrals", icon: Gift },
      { href: "/profile", label: "Profile", icon: UserRound },
    ],
  },
  {
    label: "Help",
    items: [
      { href: "/docs", label: "Docs", icon: BookOpen },
      { href: "/support", label: "Support", icon: LifeBuoy },
    ],
  },
];

export function applyTheme(theme: string) {
  const dark = theme === "dark" || (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
  document.documentElement.classList.toggle("light", !dark);
  document.documentElement.style.colorScheme = dark ? "dark" : "light";
  localStorage.setItem("cheap-theme", theme);
}

export function Shell({ user, children }: { user: ShellUser; children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [collapsed, setCollapsed] = useState(false);
  const open = menuPath === pathname;
  const isChat = pathname === '/chat';

  useEffect(() => {
    applyTheme(user.theme);
  }, [user.theme]);

  const nav = groups;

  async function cycleTheme(current: string) {
    const order = ["dark", "light", "system"] as const;
    const index = order.indexOf(current as (typeof order)[number]);
    const next = order[(index + 1) % order.length] ?? "dark";
    applyTheme(next);
    await setThemeAction(next);
    router.refresh();
  }

  return (
    <div className={isChat ? 'h-dvh overflow-hidden' : 'min-h-screen'}>
      {open ? <button className="fixed inset-0 z-30 bg-black/50 lg:hidden" aria-label="Close menu" onClick={() => setMenuPath(null)} /> : null}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-border bg-sidebar transition-[width,transform] duration-200",
          collapsed && "lg:w-[76px]",
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/overview" prefetch className="min-w-0">
            <Logo markOnly={collapsed} />
          </Link>
          <button className="lg:hidden" onClick={() => setMenuPath(null)} aria-label="Close sidebar">
            <X className="size-4" />
          </button>
        </div>
        <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {nav.map((group) => (
            <div key={group.label}>
              <p className={cn("mb-1 px-2 text-[11px] font-medium uppercase tracking-wider text-muted", collapsed && "lg:hidden")}>{group.label}</p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const active = pathname === item.href || (item.href !== "/overview" && pathname.startsWith(item.href));
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      prefetch
                      title={item.label}
                      className={cn(
                        "flex h-8 items-center gap-2 rounded-lg px-2 text-sm text-muted hover:bg-foreground/5 hover:text-foreground",
                        active && "bg-foreground/10 text-foreground",
                        collapsed && "lg:justify-center lg:px-0",
                      )}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className={cn(collapsed && "lg:hidden")}>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>
        <button
          className="m-3 hidden rounded-lg border border-border px-3 py-2 text-xs text-muted hover:text-foreground lg:block"
          onClick={() => setCollapsed((value) => !value)}
        >
          {collapsed ? "»" : "Collapse"}
        </button>
      </aside>
      <div className={cn("lg:pl-60", collapsed && "lg:pl-[76px]", isChat && 'flex h-full min-w-0 flex-col')}>
        <header className="sticky top-0 z-20 flex h-12 shrink-0 items-center gap-3 border-b border-border bg-background px-4">
          <button className="lg:hidden" onClick={() => setMenuPath(pathname)} aria-label="Open menu">
            <Menu className="size-5" />
          </button>
          <div className="ml-auto flex items-center gap-2">
            <button
              className="inline-flex size-9 items-center justify-center rounded-lg border border-border bg-card"
              aria-label="Cycle theme"
              onClick={() => cycleTheme(user.theme)}
            >
              {user.theme === "light" ? <Sun className="size-4" /> : user.theme === "system" ? <Monitor className="size-4" /> : <Moon className="size-4" />}
            </button>
            <Link href="/topup" prefetch title={`Exact balance: $${usdInput(user.balanceCredits)}`} className="font-mono text-sm tabular-nums">
              {user.balanceCredits>0 && user.balanceCredits<10000 ? formatUsdCost(user.balanceCredits) : formatUsd(user.balanceCredits)}
            </Link>
            <Dropdown.Root>
              <Dropdown.Trigger asChild>
                <Button variant="outline" size="sm" className="max-w-40">
                  <span className="truncate">{user.name}</span>
                </Button>
              </Dropdown.Trigger>
              <Dropdown.Portal>
                <Dropdown.Content className="z-50 min-w-44 rounded-lg border border-border bg-card p-1 shadow-[0_8px_24px_-12px_rgba(0,0,0,0.45)]" align="end" sideOffset={8}>
                  <Dropdown.Item className="rounded-lg px-3 py-2 text-xs text-muted outline-none">{user.email}</Dropdown.Item>
                  <MenuLink href="/profile">Profile</MenuLink>
                  <MenuLink href="/topup">Top up</MenuLink>
                  <Dropdown.Item
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-sm outline-none hover:bg-foreground/5"
                    onSelect={() => logoutAction()}
                  >
                    <LogOut className="size-4" /> Log out
                  </Dropdown.Item>
                </Dropdown.Content>
              </Dropdown.Portal>
            </Dropdown.Root>
          </div>
        </header>
        <main className={isChat ? 'flex min-h-0 min-w-0 flex-1' : 'px-4 py-8 lg:px-8'}>{children}</main>
      </div>
    </div>
  );
}

function MenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Dropdown.Item asChild>
      <Link href={href} prefetch className="block rounded-lg px-3 py-2 text-sm outline-none hover:bg-foreground/5">
        {children}
      </Link>
    </Dropdown.Item>
  );
}
