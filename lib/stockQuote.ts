// The price and next earnings date for one ticker, from Finnhub. The
// watchlist's quote route and the homepage stock check both read it, so a
// stock gets the same earnings date (and the same canary) in both places.

const BASE_URL = "https://finnhub.io/api/v1";

export interface StockQuote {
  ticker: string;
  price: number;
  change_percent: number;
  next_earnings_date: string | null;
}

export class QuoteConfigError extends Error {}

/**
 * Null when Finnhub has no price for the ticker (unknown symbol, or nothing
 * traded). Throws on a missing key or a failed request.
 */
export async function getStockQuote(ticker: string): Promise<StockQuote | null> {
  const apiKey = process.env.FINNHUB_API_KEY;
  if (!apiKey || apiKey === "your_finnhub_api_key") {
    throw new QuoteConfigError("Finnhub API key not configured");
  }

  const symbol = encodeURIComponent(ticker);
  const [quoteRes, earningsRes] = await Promise.all([
    fetch(`${BASE_URL}/quote?symbol=${symbol}&token=${apiKey}`, {
      next: { revalidate: 300 }, // cache 5 min
    }),
    fetch(`${BASE_URL}/calendar/earnings?symbol=${symbol}&token=${apiKey}`, {
      next: { revalidate: 3600 }, // cache 1 hour
    }),
  ]);

  const quoteData = await quoteRes.json();
  const earningsData = await earningsRes.json();

  // Finnhub quote: { c: current, d: change, dp: change%, h, l, o, pc, t }
  const price: number | null =
    quoteData.c != null && quoteData.c !== 0 ? quoteData.c : null;
  if (price === null) return null;

  // Finnhub earnings: { earningsCalendar: [{ date, symbol, ... }] }.
  // The nearest date that hasn't passed.
  const today = new Date().toISOString().split("T")[0];
  const upcoming = ((earningsData.earningsCalendar ?? []) as { date: string }[])
    .filter((e) => e.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date));

  return {
    ticker,
    price,
    change_percent: quoteData.dp != null ? quoteData.dp : 0,
    next_earnings_date: upcoming.length > 0 ? upcoming[0].date : null,
  };
}
