export function PageSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-foreground/10" />
      <div className="h-4 w-72 max-w-full animate-pulse rounded bg-foreground/5" />
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="h-24 animate-pulse rounded-lg bg-foreground/5" />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-lg bg-foreground/5" />
    </div>
  );
}
