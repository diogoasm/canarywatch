import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  calculateDcf,
  dividendsInWindow,
  fmpJson,
  isFmpFailure,
  parseFcfQuarters,
  parseSharesOutstanding,
  type DcfResult,
  type DividendEntry,
  type FcfQuarter,
  type ValuationData,
} from "@/lib/valuation";

// ─── Route handler ─────────────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  const ticker = request.nextUrl.searchParams.get("ticker")?.toUpperCase();
  if (!ticker) {
    return NextResponse.json({ error: "Missing ticker" }, { status: 400 });
  }

  const fmpKey = process.env.FMP_API_KEY;
  const finnhubKey = process.env.FINNHUB_API_KEY;
  if (!fmpKey) {
    return NextResponse.json(
      { error: "FMP API key not configured" },
      { status: 503 }
    );
  }

  const [cashFlowRaw, incomeRaw, profileRaw, dividendRaw, fmpDcfRaw, quoteRaw] =
    await Promise.all([
      fmpJson(`/cash-flow-statement?symbol=${ticker}&period=quarter&limit=4`, fmpKey),
      fmpJson(`/income-statement?symbol=${ticker}&period=quarter&limit=4`, fmpKey),
      fmpJson(`/profile?symbol=${ticker}`, fmpKey),
      fmpJson(`/dividends?symbol=${ticker}`, fmpKey),
      fmpJson(`/discounted-cash-flow?symbol=${ticker}`, fmpKey),
      finnhubKey
        ? fetch(
            `https://finnhub.io/api/v1/quote?symbol=${ticker}&token=${finnhubKey}`,
            { cache: "no-store" }
          )
            .then((r) => r.json())
            .catch(() => null)
        : Promise.resolve(null),
    ]);

  // ── Company profile (price fallback, shares fallback, FMP's own dcf) ─────
  // FMP sometimes returns an array and sometimes a bare object — take [0]
  // when it's an array, otherwise use the object directly.

  // stable API uses marketCap; older responses used mktCap — accept both
  type FmpProfile = {
    price?: number;
    marketCap?: number;
    mktCap?: number;
    dcf?: number;
  };
  let profile: FmpProfile | null = null;
  if (Array.isArray(profileRaw) && profileRaw.length > 0) {
    profile = profileRaw[0] as FmpProfile;
  } else if (
    profileRaw !== null &&
    typeof profileRaw === "object" &&
    !Array.isArray(profileRaw) &&
    !isFmpFailure(profileRaw)
  ) {
    profile = profileRaw as FmpProfile;
  }

  // ── Live price (Finnhub, fall back to FMP profile) ───────────────────────

  const quote = quoteRaw as { c?: number } | null;
  let currentPrice: number | null = quote?.c && quote.c !== 0 ? quote.c : null;
  if (currentPrice === null && profile?.price && profile.price > 0) {
    currentPrice = profile.price;
  }

  // ── Free cash flow trend (last 4 quarters) ───────────────────────────────

  const fcfQuarters: FcfQuarter[] = parseFcfQuarters(cashFlowRaw);

  // ── Shares outstanding: income statement, fall back to mktCap / price ────

  let sharesOutstanding = parseSharesOutstanding(incomeRaw);
  const marketCap = profile?.marketCap ?? profile?.mktCap;
  if (
    sharesOutstanding === null &&
    marketCap &&
    currentPrice !== null &&
    currentPrice > 0
  ) {
    sharesOutstanding = marketCap / currentPrice;
  }

  // ── DCF ──────────────────────────────────────────────────────────────────

  const { intrinsic, growthRate, annualFcf } = calculateDcf(
    fcfQuarters,
    sharesOutstanding
  );

  // FMP's own DCF estimate: dedicated /discounted-cash-flow endpoint on the
  // stable API, with the old profile.dcf field as a fallback
  let fmpEstimate: number | null = null;
  if (Array.isArray(fmpDcfRaw) && fmpDcfRaw.length > 0) {
    const entry = fmpDcfRaw[0] as { dcf?: number };
    if (typeof entry.dcf === "number" && entry.dcf > 0) {
      fmpEstimate = entry.dcf;
    }
  }
  if (
    fmpEstimate === null &&
    profile &&
    typeof profile.dcf === "number" &&
    profile.dcf > 0
  ) {
    fmpEstimate = profile.dcf;
  }

  // Fall back to FMP's own DCF model when we can't calculate independently
  let intrinsicValue = intrinsic;
  let dcfNote: string | null = null;
  if (intrinsicValue === null && fmpEstimate !== null) {
    console.log(
      `[valuation] ${ticker}: no usable FCF history (${fcfQuarters.length} quarters) — falling back to FMP profile.dcf = ${fmpEstimate}`
    );
    intrinsicValue = fmpEstimate;
    dcfNote =
      "Intrinsic value from FMP model — insufficient cash flow history for independent calculation";
  }

  const dcf: DcfResult = {
    applicable: intrinsicValue !== null,
    intrinsic_value: intrinsicValue,
    fmp_estimate: fmpEstimate,
    growth_rate: dcfNote === null ? growthRate : null,
    annual_fcf: annualFcf,
    shares_outstanding: sharesOutstanding,
    note: dcfNote,
  };

  // ── Dividends (free tier historical endpoint) ────────────────────────────

  // stable /dividends returns a flat array; the legacy endpoint wrapped it
  // in { historical: [...] } — accept both shapes
  let dividendHistory: DividendEntry[] = [];
  if (Array.isArray(dividendRaw)) {
    dividendHistory = dividendRaw as DividendEntry[];
  } else if (
    Array.isArray(
      (dividendRaw as { historical?: DividendEntry[] } | null)?.historical
    )
  ) {
    dividendHistory = (dividendRaw as { historical: DividendEntry[] }).historical;
  }

  const now = new Date();
  const yearAgo = new Date(now);
  yearAgo.setFullYear(now.getFullYear() - 1);

  const annualDividend = dividendsInWindow(dividendHistory, yearAgo, now);
  const paysDividend = annualDividend > 0;

  // 3-year dividend growth rate (CAGR of trailing-12-month sums)
  let dividendGrowthRate: number | null = null;
  if (paysDividend) {
    const threeYearsAgoEnd = new Date(now);
    threeYearsAgoEnd.setFullYear(now.getFullYear() - 3);
    const fourYearsAgo = new Date(now);
    fourYearsAgo.setFullYear(now.getFullYear() - 4);

    const oldAnnual = dividendsInWindow(
      dividendHistory,
      fourYearsAgo,
      threeYearsAgoEnd
    );
    if (oldAnnual > 0) {
      dividendGrowthRate = Math.pow(annualDividend / oldAnnual, 1 / 3) - 1;
    }
  }

  // "Unavailable" only when FMP has nothing at all for this ticker —
  // a live price alone doesn't make the valuation tools meaningful
  const hasData = dcf.applicable || fcfQuarters.length > 0 || paysDividend;

  let unavailableReason: string | null = null;
  if (!hasData) {
    const reasons: string[] = [];

    if (isFmpFailure(cashFlowRaw)) {
      reasons.push(`cash flow: ${cashFlowRaw.error}`);
    } else if (!Array.isArray(cashFlowRaw)) {
      reasons.push("cash flow: unexpected response shape (not an array)");
    } else if (cashFlowRaw.length === 0) {
      reasons.push("cash flow: FMP returned an empty array");
    } else {
      reasons.push("cash flow: no quarters contained a freeCashFlow value");
    }

    if (isFmpFailure(profileRaw)) {
      reasons.push(`profile: ${profileRaw.error}`);
    } else if (profile === null) {
      reasons.push("profile: empty or unexpected response");
    } else if (fmpEstimate === null) {
      reasons.push("dcf: no FMP dcf estimate available");
    }

    if (isFmpFailure(dividendRaw)) {
      reasons.push(`dividends: ${dividendRaw.error}`);
    } else if (!paysDividend) {
      reasons.push("dividends: none paid in the last 12 months");
    }

    unavailableReason = reasons.join("; ");
    console.log(
      `[valuation] ${ticker}: "data unavailable" triggered — dcf.applicable=${dcf.applicable}, fcfQuarters=${fcfQuarters.length}, paysDividend=${paysDividend}. Reasons: ${unavailableReason}`
    );
  }

  const payload: ValuationData = {
    ticker,
    current_price: currentPrice,
    dcf,
    fcf_quarters: fcfQuarters,
    pays_dividend: paysDividend,
    annual_dividend: paysDividend ? annualDividend : null,
    dividend_growth_rate: dividendGrowthRate,
    has_data: hasData,
    unavailable_reason: unavailableReason,
  };

  return NextResponse.json(payload);
}
