# ADR-0013: Plaid access tokens are read only by server-only code

## Date and status
November 28, 2026. Accepted. Extends ADR-0004 (Plaid) and ADR-0006 (server-side data access). Source: Week 6 penetration test, finding **F1** (`security/pentest-findings.md`).

## Context
The Week 6 penetration test found that the secret Plaid **access token** (which keeps reading a user's bank data) was reachable by the browser.

Here is why. Our normal server client (`src/lib/supabase/server.ts`) talks to Supabase **as the logged-in user** — the `authenticated` role — using the public anon key plus the user's login cookie. Row Level Security then limits each query to that user's own rows. The `plaid_items` table (which stores the access token) was granted to the `authenticated` role, so a logged-in person could read their **own** access token directly from the browser (for example with `supabase-js` in the dev console). The token is also stored as plain text.

A secret that unlocks bank data should never be reachable from the browser at all — not even your own. If the app ever had a cross-site scripting (XSS) bug, that token could be stolen.

The catch: because our server actions authenticate *as the user*, any table the server can read is, by the same grant, readable from the browser. The only way to give trusted server code access to a row while denying the browser is to use a role the browser never has.

## Options
- **Encrypt the token at rest** (pgcrypto / Supabase Vault): keeps the grant, but the browser could still read the ciphertext, and the app would carry encryption keys. More moving parts; does not remove browser reachability.
- **Keep it as-is:** rejected — a bank access token must not be client-reachable.
- **Read/write `plaid_items` with the service-role key** (chosen): the service-role key bypasses Row Level Security and grants, so trusted server code keeps full access, and we revoke the `authenticated` role's access so the browser cannot touch the table.

## Decision
Access `plaid_items` only through a **server-only admin client** that uses the Supabase **service-role key**, and revoke the browser role's access to the table.

- **New client:** `src/lib/supabase/admin.ts` (`createAdminClient()`), server-only, using `SUPABASE_SERVICE_ROLE_KEY` (no `NEXT_PUBLIC_` prefix). It throws if the key is missing.
- **Refactor:** `src/app/dashboard/plaid-actions.ts` now uses the admin client for all three `plaid_items` operations (insert in `connectBank`, select in `refreshTransactions`, delete in `disconnectAllBanks`). Non-secret tables (`linked_accounts`, `transactions`) still use the normal user client so Row Level Security keeps protecting them.
- **Critical rule:** the admin client **bypasses Row Level Security**, so every query on it **must filter by `user_id` by hand**. The refactor does this (the `refreshTransactions` read gained an explicit `.eq("user_id", user.id)`).
- **Migration `0006_plaid_items_server_only.sql`:** `revoke all on public.plaid_items from authenticated;` **and** `grant select, insert, update, delete on public.plaid_items to service_role;`. The grant is required because this project disables Supabase's automatic table grants (see migration 0001), so `service_role` — which bypasses Row Level Security but still needs a table-level grant — gets no access otherwise. Row Level Security stays enabled as defense in depth.

## Consequences
- The Plaid access token is no longer reachable by the browser; the attack surface for stealing it shrinks to server code only.
- **New operational step:** `SUPABASE_SERVICE_ROLE_KEY` must be set in `.env.local` (local) and in Vercel's environment variables, and migration `0006` must be run in the Supabase SQL Editor. Until both are done, connecting or refreshing a bank will fail with a clear "missing env" error.
- The service-role key is a powerful secret; it is used only in `admin.ts` and never imported into client code. New code must not use the admin client without a hand-written `user_id` filter.
- Future work: the same pattern should guard any other secret-bearing column, and finding F1's follow-up can add a BDD/CI check that fails if `plaid_items` is ever granted to `authenticated` again.
