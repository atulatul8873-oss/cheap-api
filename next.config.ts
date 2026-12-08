import type { NextConfig } from "next";
import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import { readFileSync } from "node:fs";
import { adminBasePath } from "./src/lib/admin-path";

// Use local SQLite by default. Opt into isolated local D1 for Worker development.
if (process.env.NODE_ENV === "development" && process.env.DATABASE_URL === "d1") {
  await initOpenNextCloudflareForDev();
}

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || ".next",
  // Cache Components are off: OpenNext for Cloudflare does not fully support them yet, and this app does not use "use cache".
  cacheComponents: false,
  // The dev server is bound on 0.0.0.0, which does not allow 127.0.0.1 by itself.
  // Without this, pages at 127.0.0.1 never hydrate and login submits the password in the URL.
  // The wildcard lets a trycloudflare quick tunnel load the dev assets.
  allowedDevOrigins: ["127.0.0.1", "*.trycloudflare.com"],
  poweredByHeader: false,
  devIndicators: false,
  logging: {
    // Dev logs include server-action arguments. That would print a provider key on save.
    serverFunctions: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    // Wrangler runtime vars are not injected into the Next build process.
    // Fall back to the checked-in Worker setting so normal builds retain the alias.
    const workerConfig = readFileSync(new URL('./wrangler.jsonc', import.meta.url), 'utf8');
    const configured = workerConfig.match(/^\s*"ADMIN_PATH"\s*:\s*"([a-z0-9-]+)"\s*,?\s*$/m)?.[1];
    const base = adminBasePath(process.env.ADMIN_PATH || configured);
    if (configured && base !== `/${configured}`) throw new Error('ADMIN_PATH build and Worker settings must match.');
    if (base === "/admin") return [];
    const segment = base.slice(1);
    return [
      { source: `/${segment}`, destination: "/admin" },
      { source: `/${segment}/:path*`, destination: "/admin/:path*" },
    ];
  },
  async headers() {
    const scriptSrc = ["'self'", "'unsafe-inline'", "https://challenges.cloudflare.com", "https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"];
    // React's dev overlay reconstructs stacks with eval. Production builds do not.
    if (process.env.NODE_ENV === "development") scriptSrc.push("'unsafe-eval'");
    return [
      {source:'/reset',headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]},
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Strict-Transport-Security", value: "max-age=15552000; includeSubDomains" },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              `script-src ${scriptSrc.join(" ")}`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: blob:",
              "font-src 'self'",
              "connect-src 'self' https://challenges.cloudflare.com https://www.google.com/recaptcha/",
              "frame-src https://challenges.cloudflare.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/",
              "object-src 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "frame-ancestors 'none'",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
