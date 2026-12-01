# ADR-0014: Security response headers (including a Content-Security-Policy)

## Date and status
November 28, 2026. Accepted. Source: Week 6 penetration test, finding **F2** (`security/pentest-findings.md`).

## Context
The penetration test found the live site sent the good HTTPS header (HSTS, added by Vercel) but was missing five browser-side protections: `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, and `Permissions-Policy`. Without them the app can be framed by a trick site (clickjacking), the browser can guess file types wrongly, full URLs can leak to other sites, and there is no allow-list limiting where scripts and styles may load from.

The hard part is the Content-Security-Policy (CSP). It must keep two things working:
- **Plaid Link** loads a script from `cdn.plaid.com`, opens an iframe from `cdn.plaid.com`, and calls `*.plaid.com`.
- **MUI / emotion** inject **inline** `<style>` tags, and **Next.js** injects inline bootstrap scripts.

A strict, nonce-based CSP (the gold standard) is involved to wire up with the App Router plus emotion, so we start with a working policy and note the stricter version as future work.

## Decision
Set the five headers for every route via `headers()` in `next.config.ts`.

- **CSP:** `default-src 'self'`; `object-src 'none'`; `base-uri 'self'`; `frame-ancestors 'none'`; `form-action 'self'`; `img-src 'self' data: https:`; `font-src 'self' data:`; `style-src 'self' 'unsafe-inline'`; `script-src 'self' 'unsafe-inline' https://cdn.plaid.com`; `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.plaid.com`; `frame-src https://cdn.plaid.com`.
- **X-Frame-Options:** `DENY` (plus `frame-ancestors 'none'` in the CSP — two locks).
- **X-Content-Type-Options:** `nosniff`.
- **Referrer-Policy:** `strict-origin-when-cross-origin`.
- **Permissions-Policy:** `camera=(), microphone=(), geolocation=()`.
- **HSTS** stays provided by Vercel; we do not duplicate it here.

## Consequences
- The app gains real browser-side defenses (anti-framing, MIME-sniff off, a script/style allow-list, less referrer leakage).
- **Known trade-off:** `script-src` and `style-src` allow `'unsafe-inline'` because Next.js and emotion need it. This is weaker than a nonce-based CSP, but still far better than no CSP. A nonce-based policy is the recommended future hardening.
- If a new third-party service is added (another script host, API, or iframe), its origin must be added to the matching CSP directive or it will be blocked. After any CSP change, re-test that Plaid Link opens and the pages render.
