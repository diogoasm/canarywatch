import { NextRequest, NextResponse } from "next/server";
import { getCheckDcf, type StockCheckResponse } from "@/lib/stockCheck";
import {
  CHECKS_PER_HOUR,
  FMP_DAILY_BUDGET,
  MAX_FMP_CALLS_PER_CHECK,
  checksThisHour,
  fmpCallsToday,
  logCheckEvent,
  visitorId,
} from "@/lib/stockCheckLog";
import { getStockQuote } from "@/lib/stockQuote";
import { cleanTicker } from "@/lib/ticker";

// The homepage's "Check one of your stocks". Public, so it's rate-limited per
// visitor, and the FMP part is cached per ticker for a day (lib/stockCheck.ts).

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const ticker = cleanTicker(request.nextUrl.searchParams.get("ticker"));
  if (!ticker) {
    return NextResponse.json({ error: "invalid_ticker" }, { status: 400 });
  }

  const visitor = visitorId(request);
  if ((await checksThisHour(visitor)) >= CHECKS_PER_HOUR) {
    await logCheckEvent({ kind: "limited", ticker, visitor });
    return NextResponse.json({ error: "limited" }, { status: 429 });
  }

  let quote;
  try {
    quote = await getStockQuote(ticker);
  } catch (err) {
    console.error(`[stock-check] quote failed for ${ticker}:`, err);
    return NextResponse.json({ error: "unavailable" }, { status: 503 });
  }

  // Finnhub has no price: not a stock we can check, and no FMP spent on it.
  if (!quote) {
    await logCheckEvent({ kind: "check", ticker, visitor, cached: true, fmp_calls: 0 });
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const { dcf, fmpCalls } = await getCheckDcf(
    ticker,
    quote.price,
    async () => (await fmpCallsToday()) + MAX_FMP_CALLS_PER_CHECK <= FMP_DAILY_BUDGET
  );

  await logCheckEvent({
    kind: "check",
    ticker,
    visitor,
    cached: fmpCalls === 0,
    fmp_calls: fmpCalls,
  });

  const body: StockCheckResponse = {
    ticker,
    price: quote.price,
    next_earnings_date: quote.next_earnings_date,
    dcf,
  };
  return NextResponse.json(body, {
    headers: { "Cache-Control": "no-store" },
  });
}
