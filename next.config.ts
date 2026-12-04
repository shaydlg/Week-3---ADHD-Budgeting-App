import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // These experimental features make Next.js try to pre-render pages ahead of
  // time. Our app is mostly private, per-user pages that must render fresh for
  // each person, so we keep them off to avoid pre-render conflicts.
  cacheComponents: false,
  partialPrefetching: false,
  // Strict Mode double-mounts components in development, which makes Plaid Link
  // load its script twice and jam. Off here; production already runs once.
  reactStrictMode: false,

  // Security response headers (PenTest finding F2 / ADR-0014). Applied to every
  // route. They add browser-side protections the app was missing:
  //  - Content-Security-Policy: limits where scripts, styles, and data may come
  //    from, which blunts cross-site scripting. We allow Plaid Link
  //    (cdn.plaid.com + *.plaid.com) and Supabase (*.supabase.co). MUI/emotion
  //    inject inline styles and Next.js injects inline bootstrap scripts, so
  //    'unsafe-inline' is allowed for style-src and script-src; a stricter
  //    nonce-based policy is a sensible future hardening.
  //  - X-Frame-Options + frame-ancestors: stop our pages being framed (clickjacking).
  //  - X-Content-Type-Options: stop the browser guessing file types.
  //  - Referrer-Policy: don't leak full URLs to other sites.
  //  - Permissions-Policy: turn off device features the app does not use.
  async headers() {
    // React (and Turbopack) need eval() for debugging in DEVELOPMENT only.
    // Production never uses eval, so the deployed app keeps the strict policy
    // (see ADR-0014). This only loosens script-src on the local dev server.
    const isDev = process.env.NODE_ENV !== "production";
    const scriptSrc = isDev
      ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.plaid.com"
      : "script-src 'self' 'unsafe-inline' https://cdn.plaid.com";

    const csp = [
      "default-src 'self'",
      "base-uri 'self'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'",
      "img-src 'self' data: https:",
      "font-src 'self' data:",
      "style-src 'self' 'unsafe-inline'",
      scriptSrc,
      "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.plaid.com",
      "frame-src https://cdn.plaid.com",
    ].join("; ");

    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
