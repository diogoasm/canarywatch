import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logCheckEvent } from "@/lib/stockCheckLog";
import { cleanTicker } from "@/lib/ticker";

// Adds the stock someone checked on the homepage to their watchlist once they
// have an account, with shares and cost left empty for them to fill in. The
// watchlist page calls this on load when a stock is waiting.

const VIA = ["signup", "login", "signed_in"] as const;
type Via = (typeof VIA)[number];

async function lookUpName(ticker: string): Promise<string | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey) return null;
  try {
    const res = await fetch(
      `https://finnhub.io/api/v1/search?q=${encodeURIComponent(ticker)}&token=${apiKey}`,
      { next: { revalidate: 86400 } }
    );
    const data = await res.json();
    const match = (data.result ?? []).find(
      (r: { symbol?: string }) => r.symbol === ticker
    ) as { description?: string } | undefined;
    return match?.description || null;
  } catch {
    return null;
  }
}

export async function POST(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as {
    ticker?: unknown;
    company_name?: unknown;
    via?: unknown;
  } | null;
  const ticker = cleanTicker(body?.ticker);
  if (!ticker) {
    return NextResponse.json({ error: "invalid_ticker" }, { status: 400 });
  }
  const via: Via = VIA.includes(body?.via as Via) ? (body!.via as Via) : "signed_in";

  // Already there (added by hand, or on another device): nothing to do.
  const { data: existing, error: readError } = await supabase
    .from("watchlist")
    .select("id")
    .eq("ticker", ticker)
    .limit(1);
  if (readError) {
    console.error("[carry-over] read failed:", readError);
    return NextResponse.json({ error: "read_failed" }, { status: 500 });
  }
  if (existing && existing.length > 0) {
    return NextResponse.json({ status: "exists", ticker });
  }

  const givenName =
    typeof body?.company_name === "string" ? body.company_name.trim().slice(0, 120) : "";
  const companyName = givenName || (await lookUpName(ticker)) || ticker;

  const { error: insertError } = await supabase.from("watchlist").insert({
    user_id: user.id,
    ticker,
    company_name: companyName,
    shares: null,
    avg_buy_price: null,
  });
  if (insertError) {
    // 23502 (not null) means migration 005 hasn't been run yet.
    console.error("[carry-over] insert failed:", insertError);
    return NextResponse.json({ error: "insert_failed" }, { status: 500 });
  }

  await logCheckEvent({ kind: "added", ticker, user_id: user.id, via });
  return NextResponse.json({ status: "added", ticker });
}
