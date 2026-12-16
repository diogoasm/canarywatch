import { unstable_cache } from "next/cache";
import {
  calculateDcf,
  fmpJson,
  isFmpFailure,
  parseFcfQuarters,
  parseSharesOutstanding,
} from "@/lib/valuation";

// The DCF line of the homepage stock check. Same model as the valuation page
// (lib/valuation.ts), but only the calls that model needs, and each ticker's
// answer is kept for a day because FMP's free plan allows 250 calls a day.
//
// FMP calls for one ticker the cache doesn't have:
//   cash-flow-statement + income-statement   2, always
//   profile                                  +1, only when the income
//                                            statement has no share count
// A ticker Finnhub has no price for never gets this far (0 calls).

export type CheckDcf =
  /** Our model's value per share. */
  | { status: "ok"; intrinsic_value: number }
  /** Cash flow over the last four quarters isn't positive. */
  | { status: "negative" }
  /** FMP has no cash flow figures for this stock. */
  | { status: "no_data" }
  /** FMP failed, or today's budget for the check is spent. Not cached. */
  | { status: "unavailable" };

/** What /api/stock/check returns when the check went through. */
export interface StockCheckResponse {
  ticker: string;
  price: number | null;
  next_earnings_date: string | null;
  dcf: CheckDcf;
}

const CACHE_SECONDS = 24 * 60 * 60;

// FMP answers that mean "nothing for this symbol on our plan", worth keeping
// for a day. Anything else (429 when the day's calls are gone, 5xx, network)
// is thrown, so the cache doesn't keep it and the next check tries again.
const NO_DATA_STATUSES = [402, 404];

class TryLater extends Error {}

function failedForNow(raw: unknown): boolean {
  return (
    isFmpFailure(raw) &&
    !(raw.status !== undefined && NO_DATA_STATUSES.includes(raw.status))
  );
}

async function computeDcf(
  ticker: string,
  price: number | null,
  spent: { calls: number }
): Promise<CheckDcf> {
  const key = process.env.FMP_API_KEY;
  if (!key) throw new TryLater("FMP API key not configured");

  const symbol = encodeURIComponent(ticker);
  const [cashFlowRaw, incomeRaw] = await Promise.all([
    fmpJson(`/cash-flow-statement?symbol=${symbol}&period=quarter&limit=4`, key, CACHE_SECONDS),
    fmpJson(`/income-statement?symbol=${symbol}&period=quarter&limit=4`, key, CACHE_SECONDS),
  ]);
  spent.calls += 2;
  if (failedForNow(cashFlowRaw) || failedForNow(incomeRaw)) {
    throw new TryLater(`FMP failed for ${ticker}`);
  }

  const quarters = parseFcfQuarters(cashFlowRaw);
  if (quarters.length === 0) return { status: "no_data" };

  let shares = parseSharesOutstanding(incomeRaw);
  let { intrinsic, annualFcf } = calculateDcf(quarters, shares);
  if (annualFcf !== null && annualFcf <= 0) return { status: "negative" };

  // Positive cash flow but no share count: market cap / price, as the
  // valuation page does.
  if (intrinsic === null && price !== null && price > 0) {
    const profileRaw = await fmpJson(`/profile?symbol=${symbol}`, key, CACHE_SECONDS);
    spent.calls += 1;
    if (failedForNow(profileRaw)) throw new TryLater(`FMP profile failed for ${ticker}`);

    const profile = (Array.isArray(profileRaw) ? profileRaw[0] : profileRaw) as
      | { marketCap?: number; mktCap?: number }
      | undefined;
    const marketCap = profile?.marketCap ?? profile?.mktCap;
    if (marketCap && marketCap > 0) {
      shares = marketCap / price;
      ({ intrinsic } = calculateDcf(quarters, shares));
    }
  }

  return intrinsic !== null && intrinsic > 0
    ? { status: "ok", intrinsic_value: intrinsic }
    : { status: "no_data" };
}

// Two people checking the same uncached ticker at once share one lookup.
const inFlight = new Map<string, Promise<CheckDcf>>();

/**
 * The DCF line for a ticker, from the day's cache when there is one.
 * `mayCallFmp` is asked only when FMP would actually be called.
 * `fmpCalls` is 0 when the answer came from the cache.
 */
export async function getCheckDcf(
  ticker: string,
  price: number | null,
  mayCallFmp: () => Promise<boolean>
): Promise<{ dcf: CheckDcf; fmpCalls: number }> {
  const spent = { calls: 0 };

  let lookup = inFlight.get(ticker);
  if (!lookup) {
    // Only the ticker is in the cache key. The price is read from the
    // closure: putting it in the key would make every check a miss.
    const load = unstable_cache(
      async () => {
        if (!(await mayCallFmp())) throw new TryLater("Daily FMP budget for checks spent");
        return computeDcf(ticker, price, spent);
      },
      ["stock-check-dcf-v1", ticker],
      { revalidate: CACHE_SECONDS }
    );
    lookup = load().finally(() => inFlight.delete(ticker));
    inFlight.set(ticker, lookup);
  }

  try {
    return { dcf: await lookup, fmpCalls: spent.calls };
  } catch (err) {
    console.error(`[stock-check] DCF unavailable for ${ticker}:`, (err as Error).message);
    return { dcf: { status: "unavailable" }, fmpCalls: spent.calls };
  }
}
