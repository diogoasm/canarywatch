import { createHmac } from "crypto";
import type { NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

// Counting for the homepage stock check: how many checks happen, how many
// end with the stock on a new watchlist, and the numbers that keep the
// public endpoint from spending FMP's 250 calls a day.
//
// Every event is printed as one `[stock-check]` line (Vercel logs) and, when
// migration 005 has been run and the service role key works, saved in
// `stock_checks`. Rate limits read the table, so they hold across server
// instances; without it they fall back to this instance's memory.

export const CHECKS_PER_HOUR = 10;
/** FMP calls the check may spend in 24 hours, leaving the rest of the 250 for the app. */
export const FMP_DAILY_BUDGET = 150;
/** The most one uncached check can cost (see lib/stockCheck.ts). */
export const MAX_FMP_CALLS_PER_CHECK = 3;

const TABLE = "stock_checks";
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type CheckEvent =
  | { kind: "check"; ticker: string; visitor: string; cached: boolean; fmp_calls: number }
  | { kind: "limited"; ticker: string; visitor: string }
  | { kind: "added"; ticker: string; user_id: string; via: string };

// ─── Visitors ──────────────────────────────────────────────────────────────

/**
 * A visitor is their IP address, hashed with a secret and the date, so the
 * table never holds an address and a hash can't be followed past one day.
 */
export function visitorId(request: NextRequest): string {
  const ip =
    request.ip ??
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "unknown";
  const day = new Date().toISOString().slice(0, 10);
  const secret =
    process.env.STOCK_CHECK_SALT ||
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    "canary-stock-check";
  return createHmac("sha256", secret).update(`${day}|${ip}`).digest("hex").slice(0, 32);
}

// ─── This instance's memory (the fallback) ─────────────────────────────────

const memoryChecks = new Map<string, number[]>();
const memoryFmp: { at: number; calls: number }[] = [];

function remember(event: CheckEvent) {
  const now = Date.now();
  if (event.kind === "check") {
    const times = (memoryChecks.get(event.visitor) ?? []).filter((t) => now - t < HOUR_MS);
    times.push(now);
    memoryChecks.set(event.visitor, times);
    if (event.fmp_calls > 0) memoryFmp.push({ at: now, calls: event.fmp_calls });
  }
  // Keep both from growing without end on a long-lived server.
  while (memoryFmp.length && now - memoryFmp[0].at > DAY_MS) memoryFmp.shift();
  if (memoryChecks.size > 5000) memoryChecks.clear();
}

// Say once per instance that the table isn't there, not on every request.
let warnedNoTable = false;
function tableProblem(where: string, message: string) {
  if (warnedNoTable) return;
  warnedNoTable = true;
  console.error(`[stock-check] ${where}: ${message} (falling back to memory)`);
}

// ─── Reads ─────────────────────────────────────────────────────────────────

/** Checks this visitor made in the last hour. */
export async function checksThisHour(visitor: string): Promise<number> {
  const inMemory = (memoryChecks.get(visitor) ?? []).filter(
    (t) => Date.now() - t < HOUR_MS
  ).length;

  const db = createAdminClient();
  if (!db) return inMemory;
  const { count, error } = await db
    .from(TABLE)
    .select("id", { count: "exact", head: true })
    .eq("kind", "check")
    .eq("visitor", visitor)
    .gte("created_at", new Date(Date.now() - HOUR_MS).toISOString());
  if (error) {
    tableProblem("couldn't count checks", error.message);
    return inMemory;
  }
  // Memory also sees this instance's checks the table hasn't saved yet.
  return Math.max(count ?? 0, inMemory);
}

/** FMP calls the check has spent in the last 24 hours. */
export async function fmpCallsToday(): Promise<number> {
  const inMemory = memoryFmp
    .filter((e) => Date.now() - e.at < DAY_MS)
    .reduce((sum, e) => sum + e.calls, 0);

  const db = createAdminClient();
  if (!db) return inMemory;
  const { data, error } = await db
    .from(TABLE)
    .select("fmp_calls")
    .eq("kind", "check")
    .gt("fmp_calls", 0)
    .gte("created_at", new Date(Date.now() - DAY_MS).toISOString());
  if (error) {
    tableProblem("couldn't read FMP spend", error.message);
    return inMemory;
  }
  const saved = (data ?? []).reduce((sum, r) => sum + (r.fmp_calls ?? 0), 0);
  return Math.max(saved, inMemory);
}

// ─── Writes ────────────────────────────────────────────────────────────────

export async function logCheckEvent(event: CheckEvent): Promise<void> {
  remember(event);

  // The visitor hash stays out of the logs; it's only for the rate limit.
  const { kind, ticker } = event;
  const detail =
    event.kind === "check"
      ? { cached: event.cached, fmp_calls: event.fmp_calls }
      : event.kind === "added"
        ? { via: event.via }
        : {};
  console.log(`[stock-check] ${JSON.stringify({ event: kind, ticker, ...detail })}`);

  const db = createAdminClient();
  if (!db) return;
  const { error } = await db.from(TABLE).insert(event);
  if (error) tableProblem("couldn't save event", error.message);
}
