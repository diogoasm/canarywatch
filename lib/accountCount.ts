import "server-only";
import { createClient } from "@supabase/supabase-js";
import { unstable_cache } from "next/cache";

// How many accounts exist, for the public counter. Server-only: it needs the
// service role key (the anon role has no grant on profiles), and that key
// must never reach the browser.

const TIMEOUT_MS = 3000;

async function countProfiles(): Promise<number> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Supabase service role is not configured");

  const db = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
    global: {
      // No `cache: "no-store"` here (unlike lib/supabase/admin.ts): during a
      // static render that would make the page dynamic. unstable_cache below
      // owns the freshness.
      fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) }),
    },
  });

  const { count, error } = await db.from("profiles").select("*", { count: "exact", head: true });
  if (error) throw new Error(error.message);
  if (typeof count !== "number") throw new Error("No count returned");
  return count;
}

// Errors throw inside the cache so they are not stored: the next render tries again.
const cachedCount = unstable_cache(countProfiles, ["account-count-v1"], { revalidate: 3600 });

/** Number of rows in public.profiles, cached for an hour. Null on any error. */
export async function getAccountCount(): Promise<number | null> {
  try {
    return await cachedCount();
  } catch (err) {
    console.error("[account-count] unavailable:", (err as Error).message);
    return null;
  }
}
