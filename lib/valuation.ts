// The DCF model and the FMP fetch helper, shared by the valuation page's API
// (/api/valuation) and the homepage stock check (/api/stock/check).

// FMP's legacy /api/v3 endpoints return HTTP 403 for newer free API keys —
// all data now comes from the /stable API.
export const FMP_BASE = "https://financialmodelingprep.com/stable";

// DCF assumptions — conservative, fixed
export const DISCOUNT_RATE = 0.1; // r
export const TERMINAL_GROWTH = 0.025; // g∞
export const MAX_GROWTH = 0.15; // cap on observed FCF growth
export const FALLBACK_GROWTH = 0.03; // used when FCF is shrinking
export const PROJECTION_YEARS = 5;

// ─── Response shape ────────────────────────────────────────────────────────

export interface FcfQuarter {
  date: string;
  free_cash_flow: number;
}

export interface DcfResult {
  applicable: boolean;
  intrinsic_value: number | null; // our calculation, per share
  fmp_estimate: number | null; // FMP profile's own dcf value (cross-check)
  growth_rate: number | null; // growth assumption used (fraction)
  annual_fcf: number | null; // annualised FCF the model starts from
  shares_outstanding: number | null;
  note: string | null; // set when intrinsic value comes from FMP's model instead of ours
}

export interface ValuationData {
  ticker: string;
  current_price: number | null;
  dcf: DcfResult;
  fcf_quarters: FcfQuarter[];
  pays_dividend: boolean;
  annual_dividend: number | null; // trailing 12-month dividend per share (D0)
  dividend_growth_rate: number | null; // fraction, 3-year CAGR
  has_data: boolean;
  unavailable_reason: string | null; // specific failure reason when has_data is false
}

// ─── FMP fetch helper ──────────────────────────────────────────────────────

// Fetches an FMP endpoint with detailed logging. On failure returns
// { error } describing what went wrong so the route can report a
// specific "data unavailable" reason instead of a generic one.
export type FmpFailure = { error: string; status?: number };

export function isFmpFailure(v: unknown): v is FmpFailure {
  return (
    typeof v === "object" &&
    v !== null &&
    !Array.isArray(v) &&
    "error" in v &&
    typeof (v as FmpFailure).error === "string"
  );
}

export async function fmpJson(
  path: string,
  key: string,
  revalidate = 3600
): Promise<unknown> {
  const url = `${FMP_BASE}${path}${path.includes("?") ? "&" : "?"}apikey=${key}`;
  const maskedUrl = url.replace(key, "****");
  try {
    const res = await fetch(url, { next: { revalidate } });
    const bodyText = await res.text();
    console.log(
      `[valuation] GET ${maskedUrl} → HTTP ${res.status} | body: ${bodyText.slice(0, 200)}`
    );
    if (!res.ok) {
      return {
        error: `HTTP ${res.status} from ${path.split("?")[0]}`,
        status: res.status,
      };
    }
    try {
      return JSON.parse(bodyText);
    } catch {
      console.error(`[valuation] GET ${maskedUrl} → invalid JSON`);
      return { error: `Invalid JSON from ${path.split("?")[0]}` };
    }
  } catch (err) {
    console.error(`[valuation] GET ${maskedUrl} → network error:`, err);
    return { error: `Network error calling ${path.split("?")[0]}` };
  }
}

export interface DividendEntry {
  date: string;
  adjDividend?: number;
  dividend?: number;
}

// Sum of dividends per share paid within [start, end)
export function dividendsInWindow(
  entries: DividendEntry[],
  start: Date,
  end: Date
): number {
  return entries.reduce((sum, e) => {
    const d = new Date(e.date + "T00:00:00");
    if (d >= start && d < end) {
      return sum + (e.adjDividend ?? e.dividend ?? 0);
    }
    return sum;
  }, 0);
}

// ─── Parsing FMP responses ────────────────────────────────────────────────

/** Quarterly free cash flow from /cash-flow-statement, oldest first. */
export function parseFcfQuarters(cashFlowRaw: unknown): FcfQuarter[] {
  if (!Array.isArray(cashFlowRaw)) return [];
  return (cashFlowRaw as { date: string; freeCashFlow?: number }[])
    .filter((q) => typeof q.freeCashFlow === "number")
    .map((q) => ({ date: q.date, free_cash_flow: q.freeCashFlow! }))
    .reverse(); // oldest → newest
}

/** Diluted share count from the latest quarter of /income-statement. */
export function parseSharesOutstanding(incomeRaw: unknown): number | null {
  if (!Array.isArray(incomeRaw) || incomeRaw.length === 0) return null;
  const latest = incomeRaw[0] as {
    weightedAverageShsOutDil?: number;
    weightedAverageShsOut?: number;
  };
  const shs = latest.weightedAverageShsOutDil ?? latest.weightedAverageShsOut;
  return typeof shs === "number" && shs > 0 ? shs : null;
}

// ─── Manual DCF (free-tier data only) ──────────────────────────────────────

export function calculateDcf(
  fcfQuarters: FcfQuarter[], // oldest → newest
  sharesOutstanding: number | null
): { intrinsic: number | null; growthRate: number | null; annualFcf: number | null } {
  if (fcfQuarters.length === 0) {
    return { intrinsic: null, growthRate: null, annualFcf: null };
  }

  // Annualise: average quarterly FCF × 4 (robust when fewer than 4 quarters)
  const avgQuarterly =
    fcfQuarters.reduce((s, q) => s + q.free_cash_flow, 0) / fcfQuarters.length;
  const annualFcf = avgQuarterly * 4;

  if (annualFcf <= 0) {
    return { intrinsic: null, growthRate: null, annualFcf };
  }

  // Growth assumption: newest vs oldest quarter across the window (~YoY).
  // Growing → cap at 15%. Shrinking → conservative 3% default.
  const oldest = fcfQuarters[0].free_cash_flow;
  const newest = fcfQuarters[fcfQuarters.length - 1].free_cash_flow;
  let growthRate = FALLBACK_GROWTH;
  if (oldest > 0 && newest > oldest) {
    growthRate = Math.min((newest - oldest) / oldest, MAX_GROWTH);
  }

  if (sharesOutstanding === null || sharesOutstanding <= 0) {
    return { intrinsic: null, growthRate, annualFcf };
  }

  // Project 5 years of FCF, discount back at 10%
  let presentValue = 0;
  let fcf = annualFcf;
  for (let year = 1; year <= PROJECTION_YEARS; year++) {
    fcf *= 1 + growthRate;
    presentValue += fcf / Math.pow(1 + DISCOUNT_RATE, year);
  }

  // Terminal value: Year 5 FCF × (1 + g∞) / (r − g∞), discounted 5 years
  const terminalValue =
    (fcf * (1 + TERMINAL_GROWTH)) / (DISCOUNT_RATE - TERMINAL_GROWTH);
  presentValue += terminalValue / Math.pow(1 + DISCOUNT_RATE, PROJECTION_YEARS);

  return {
    intrinsic: presentValue / sharesOutstanding,
    growthRate,
    annualFcf,
  };
}
