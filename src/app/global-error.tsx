"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className="dark">
      <body style={{ margin: 0, background: "#09090b", color: "#fafafa", fontFamily: "ui-sans-serif, system-ui, sans-serif" }}>
        <main style={{ maxWidth: 480, margin: "0 auto", padding: "18vh 24px" }}>
          <p style={{ letterSpacing: "0.16em", textTransform: "uppercase", fontSize: 12, color: "#a1a1aa" }}>500</p>
          <h1 style={{ fontSize: 18, fontWeight: 500 }}>Something went wrong</h1>
          <button type="button" onClick={() => reset()} style={{ marginTop: 24, height: 32, border: 0, borderRadius: 8, background: "#fafafa", color: "#09090b", padding: "0 12px" }}>Try again</button>
        </main>
      </body>
    </html>
  );
}
