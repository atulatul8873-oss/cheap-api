import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/logo";

export function SiteFrame({
  signedIn,
  scheme,
  children,
}: {
  signedIn: boolean;
  scheme?: "dark" | "light";
  children: ReactNode;
}) {
  return (
    <div className={scheme}>
      <div className="flex min-h-screen flex-col bg-background text-foreground">
        <header className="sticky top-0 z-20 border-b border-border bg-background">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
            <Link href="/"><Logo /></Link>
            <nav className="flex items-center gap-1 text-sm text-muted">
              <Link href="/pricing" className="hidden whitespace-nowrap px-3 py-2 hover:text-foreground sm:inline">Prices</Link>
              <Link href="/docs" className="hidden whitespace-nowrap px-3 py-2 hover:text-foreground md:inline">Docs</Link>
              {signedIn ? (
                <Link href="/overview" className="ml-2 inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg bg-foreground px-3 font-medium text-background">Dashboard</Link>
              ) : (
                <>
                  <Link href="/login" className="whitespace-nowrap px-3 py-2 hover:text-foreground">Log in</Link>
                  <Link href="/signup" className="ml-2 inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-lg bg-foreground px-3 font-medium text-background">Create account</Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <div className="flex-1">{children}</div>
        <footer className="border-t border-border">
          <div className="mx-auto grid max-w-6xl gap-8 px-6 py-12 sm:grid-cols-[1.4fr_1fr_1fr]">
            <div>
              <Logo />
              <p className="mt-3 max-w-xs text-sm leading-6 text-muted">A prepaid USD balance for the models you already call. One key, crypto top-up, spend limits.</p>
            </div>
            <div className="text-sm">
              <p className="font-medium">Product</p>
              <div className="mt-3 flex flex-col gap-2 text-muted">
                <Link href="/pricing" className="hover:text-foreground">Prices</Link>
                <Link href="/docs" className="hover:text-foreground">Docs</Link>
                <Link href="/signup" className="hover:text-foreground">Create account</Link>
              </div>
            </div>
            <div className="text-sm">
              <p className="font-medium">Legal</p>
              <div className="mt-3 flex flex-col gap-2 text-muted">
                <Link href="/terms" className="hover:text-foreground">Terms</Link>
                <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
                <Link href="/refunds" className="hover:text-foreground">Refunds</Link>
                <Link href="/contacts" className="hover:text-foreground">Contacts</Link>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  );
}
