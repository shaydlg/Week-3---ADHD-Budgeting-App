import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// SERVER-ONLY Supabase client. It uses the service-role key, which BYPASSES Row
// Level Security. Only ever import this from trusted server code (server
// actions, route handlers) — never from a client component.
//
// Why this exists: some rows hold secrets the browser must never read (for
// example a Plaid access token in `plaid_items`). Our normal server client acts
// as the logged-in user (the "authenticated" role), so any table it can read is
// also readable from the browser. To keep a secret truly server-only, we read it
// with this admin client and revoke the browser role's access to that table.
//
// IMPORTANT: because this client bypasses Row Level Security, it is NOT limited
// to the current user's rows. Every query you run with it MUST filter by
// user_id yourself. See ADR-0013.
export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceRoleKey) {
    throw new Error(
      "Supabase admin client missing env: set SUPABASE_SERVICE_ROLE_KEY " +
        "(a server-only secret, never prefixed with NEXT_PUBLIC_)."
    );
  }

  return createSupabaseClient(url, serviceRoleKey, {
    // No user session: this client is not a person, it is trusted server code.
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
