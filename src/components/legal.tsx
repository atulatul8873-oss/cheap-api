export function Legal({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-3xl space-y-4 px-4 py-14 text-sm leading-6 text-muted">
      <p className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-warning">Template — replace this text before you accept real payments or publish the site.</p>
      <h1 className="text-lg font-medium tracking-tight text-foreground">{title}</h1>
      {children}
    </main>
  );
}
