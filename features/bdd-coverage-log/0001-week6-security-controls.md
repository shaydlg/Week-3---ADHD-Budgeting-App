# 0001 — Week 6 security controls get executable @security scenarios

- **Date:** 2026-12-01
- **Change:** Week 6 PenTest fixes F1 (server-only Plaid/service-role secret, ADR-0013) and F2 (security response headers, ADR-0014).
- **Branch / PR:** security/week6-pentest-fixes

## Scenarios added

| Feature | Scenario | Audience | Use case | Severity | Status |
|---|---|---|---|---|---|
| security/plaid-secrets.feature | The service-role key never appears in client-reachable code | authenticated-user | service-role-key-not-in-client | critical | covered |
| security/plaid-secrets.feature | The plaid_items table is accessed only through the server-only admin client | authenticated-user | plaid-items-admin-only | critical | covered |
| security/response-headers.feature | The app configures the five core security headers | guest | security-headers-present | high | covered |

## Gate outcome (the receipt)

- `npm run check:gherkin` — all feature files parse (official @cucumber/gherkin parser).
- `npm run test:bdd` — 3 scenarios across 2 features ran; every step passed.
- Discrimination proven: planting a file that leaks `SUPABASE_SERVICE_ROLE_KEY` made the suite fail (naming the offending file); removing it returned the suite to green.

## Real guarantee (control vs. test)

- The **structural control** for F1 is the service-role-only `admin.ts` client plus migration 0006 (revoke from `authenticated`, grant `service_role`); for F2 it is the `headers()` block in `next.config.ts`.
- The **scenarios** check that the control is in place in code (secret not client-reachable, `plaid_items` only via the admin client, the five headers configured). Live runtime behavior (RLS denial, headers actually served) is additionally evidenced in `security/pentest-findings.md`.

## Next

- Grow the matrix: add @security scenarios for the remaining findings (F3 CI gates, F5 sandbox guard, F7 validation) and for the RLS/IDOR control as a runtime test.
