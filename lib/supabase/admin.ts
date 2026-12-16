import { createClient } from "@supabase/supabase-js";

// Server-only client for tables nobody signed in should read or write
// (market snapshots, stock check events). Null without a service role key:
// callers treat that as "no table" and carry on.

const TIMEOUT_MS = 3000;

export function createAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  // The anon role has no table grants.
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      // Next caches fetches by default, which would freeze what we read.
      fetch: (input, init) =>
        fetch(input, {
          ...init,
          cache: "no-store",
          signal: AbortSignal.timeout(TIMEOUT_MS),
        }),
    },
  });
}
