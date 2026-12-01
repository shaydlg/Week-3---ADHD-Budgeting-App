-- Security fix for PenTest finding F1 (see docs/adr/0013-server-only-plaid-secrets.md).
--
-- The plaid_items table holds each connected bank's secret Plaid access_token.
-- It was granted to the "authenticated" role, which means a logged-in person
-- could read their own access_token straight from the browser. Secrets must be
-- server-only.
--
-- The server now reads and writes plaid_items with the service-role key (which
-- bypasses Row Level Security), so the browser (authenticated) role no longer
-- needs any access to this table. Revoke it.
--
-- Row Level Security stays ENABLED on the table as defense in depth. Run once in
-- the Supabase SQL Editor.

revoke all on public.plaid_items from authenticated;

-- This project disables Supabase's "automatically expose new tables" (see
-- migration 0001), so no role gets table grants unless we add them. The server
-- now uses the service_role key, which bypasses Row Level Security but STILL
-- needs a table-level grant to read/write. Grant it (service_role is used only
-- by trusted server code and never reaches the browser).
grant select, insert, update, delete on public.plaid_items to service_role;

-- Net effect: the browser (authenticated) role can no longer touch plaid_items,
-- while trusted server code (service_role) can. All server queries on plaid_items
-- filter by user_id by hand (see src/app/dashboard/plaid-actions.ts).
