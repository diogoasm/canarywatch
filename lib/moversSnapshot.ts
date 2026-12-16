import { createAdminClient as adminClient } from "@/lib/supabase/admin";
import type { Mover, MoverListKey } from "@/lib/movers";

// The best movers lists of the session, kept in Supabase so there's something
// to show once the market closes. One row per list. Every failure here (no
// key, no table, Supabase paused) means "no snapshot": the table still works.

export interface MoversSnapshot {
  list: MoverListKey;
  session_date: string;
  taken_at: string;
  movers: Mover[];
}

const TABLE = "market_snapshots";

/** Null when snapshots can't be read at all. */
export async function readSnapshots(): Promise<MoversSnapshot[] | null> {
  const supabase = adminClient();
  if (!supabase) return null;

  const { data, error } = await supabase
    .from(TABLE)
    .select("list, session_date, taken_at, movers");
  if (error) {
    console.error("[movers] couldn't read snapshots:", error.message);
    return null;
  }
  return data as MoversSnapshot[];
}

export async function saveSnapshots(rows: MoversSnapshot[]): Promise<void> {
  const supabase = adminClient();
  if (!supabase || rows.length === 0) return;

  const { error } = await supabase
    .from(TABLE)
    .upsert(rows, { onConflict: "list" });
  if (error) console.error("[movers] couldn't save snapshots:", error.message);
}
