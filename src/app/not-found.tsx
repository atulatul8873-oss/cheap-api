import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-lg flex-col justify-center px-6">
      <p className="text-xs uppercase tracking-[0.16em] text-muted">404</p>
      <h1 className="mt-2 text-lg font-medium tracking-tight">That page is not here</h1>
      <p className="mt-2 text-sm text-muted">The address is wrong, or the page was removed.</p>
      <Link href="/" className="mt-6 inline-flex h-8 w-fit items-center rounded-lg bg-foreground px-3 text-sm font-medium text-background">Back home</Link>
    </main>
  );
}
