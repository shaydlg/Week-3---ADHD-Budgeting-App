# 0002 — F5 and F7 controls get executable @security scenarios

- **Date:** 2026-12-01
- **Change:** PenTest fixes F5 (the Plaid sandbox-connect action now requires a
  logged-in user and sandbox mode) and F7 (server-side bill input hardening: a
  recurrence allow-list and an amount cap, in `src/lib/bill-validation.ts`).
- **Branch / PR:** security/week6-pentest-fixes

## Scenarios added

| Feature | Scenario | Audience | Severity | Status |
|---|---|---|---|---|
| security/server-action-auth.feature | Every exported Plaid server action checks the logged-in user | guest | high | covered |
| security/input-validation.feature | The bill validator enforces a recurrence allow-list and an amount cap | authenticated-user | medium | covered |

## Gate outcome (the receipt)

- `npm run check:gherkin` — 4 feature files parse.
- `npm run test:bdd` — 5 scenarios across 4 features ran; every step passed.
- `npm run bdd:index:check` — datastore in sync.
- Unit tests `src/lib/bill-validation.test.ts` — 4 passed.

## Real guarantee (control vs. test)

- F5: the structural control is the `getUser()` + `PLAID_ENV === "sandbox"` guard
  at the top of `connectSandboxBank`; the scenario checks every exported Plaid
  action references a user check.
- F7: the structural control is `isValidRecurrence` + `isAmountWithinCap`, called
  by the `addBill`/`editBill` server actions; the scenario checks the rules exist,
  and the unit tests check they behave.

## Note

- F6 (permissive CORS on public pages) was reviewed and needs no code change:
  Next.js server actions reject cross-origin POSTs by default and Supabase sets
  its own CORS; the `*` applies only to public static GET responses that carry no
  private data.
