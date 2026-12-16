import { resolveEarningsCanary } from "@/lib/canary";
import { daysUntil } from "@/lib/utils";
import type { CanaryStatus } from "@/types";
import { wellKnownName, wellKnownRank } from "@/lib/wellKnown";

// Who reports soon, for the homepage: the hero's example canaries and the
// "This week's earnings" strip. One Finnhub call covers both (the earnings
// calendar for the next three weeks), cached for an hour, so a visitor costs
// no API calls at all: the page is rebuilt with it at most once an hour.

const BASE_URL = "https://finnhub.io/api/v1";
const WINDOW_DAYS = 21;
const CACHE_SECONDS = 60 * 60;

/** When in the day they report: before the open, after the close, during. */
export type ReportTime = "bmo" | "amc" | "dmh" | "";

export interface UpcomingEarning {
  ticker: string;
  name: string;
  date: string;
  hour: ReportTime;
}

export interface HeroExample {
  ticker: string;
  name: string;
  earnings_date: string | null;
  /** Worked out once, on the server, so the page and the browser agree. */
  status: CanaryStatus;
  reason: string;
}

function isoDay(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

const byRank = (a: { ticker: string }, b: { ticker: string }) =>
  (wellKnownRank(a.ticker) ?? 1e9) - (wellKnownRank(b.ticker) ?? 1e9);

/**
 * Well-known companies reporting in the next three weeks, best known first.
 * Null when the calendar can't be read.
 */
export async function getUpcomingEarnings(): Promise<UpcomingEarning[] | null> {
  const token = process.env.FINNHUB_API_KEY;
  if (!token || token === "your_finnhub_api_key") return null;

  try {
    const res = await fetch(
      `${BASE_URL}/calendar/earnings?from=${isoDay(0)}&to=${isoDay(WINDOW_DAYS)}&token=${token}`,
      { next: { revalidate: CACHE_SECONDS } }
    );
    if (!res.ok) {
      console.error("[upcoming earnings] Finnhub HTTP", res.status);
      return null;
    }
    const data = (await res.json()) as {
      earningsCalendar?: { symbol?: string; date?: string; hour?: string }[];
    };

    // The calendar lists some symbols twice; keep each company's next date.
    const next = new Map<string, UpcomingEarning>();
    for (const row of data.earningsCalendar ?? []) {
      const ticker = row.symbol ?? "";
      const name = wellKnownName(ticker);
      if (!name || !row.date) continue;
      const seen = next.get(ticker);
      if (seen && seen.date <= row.date) continue;
      const hour = (["bmo", "amc", "dmh"].includes(row.hour ?? "") ? row.hour : "") as ReportTime;
      next.set(ticker, { ticker, name, date: row.date, hour });
    }
    return Array.from(next.values()).sort(byRank);
  } catch (err) {
    console.error("[upcoming earnings] failed:", err);
    return null;
  }
}

// Stocks nearly everyone has heard of, for the grey ("nothing to flag")
// examples, as long as they aren't reporting soon.
const GREY_POOL = ["AAPL", "TSLA", "NVDA", "MSFT", "AMZN", "GOOGL", "META"];

/**
 * Three or four examples for the hero's canary, a mix of red, yellow and grey
 * where the calendar allows: red first, since it's the one shown alone when
 * motion is reduced.
 */
export function pickHeroExamples(upcoming: UpcomingEarning[]): HeroExample[] {
  const inDays = (e: UpcomingEarning) => daysUntil(e.date);
  const red = upcoming.find((e) => inDays(e) >= 0 && inDays(e) <= 7);
  const yellow = upcoming.find((e) => inDays(e) >= 8 && inDays(e) <= WINDOW_DAYS);

  const reporting = new Set(upcoming.map((e) => e.ticker));
  const example = (ticker: string, name: string, date: string | null): HeroExample => ({
    ticker,
    name,
    earnings_date: date,
    ...resolveEarningsCanary(date),
  });
  const greys = GREY_POOL.filter((t) => !reporting.has(t)).map((t) =>
    example(t, wellKnownName(t) ?? t, null)
  );

  const flagged = [red, yellow]
    .filter((e): e is UpcomingEarning => Boolean(e))
    .map((e) => example(e.ticker, e.name, e.date));

  // red, grey, yellow, grey
  const examples: HeroExample[] = [];
  const greyQueue = greys.slice(0, Math.max(2, 4 - flagged.length));
  if (flagged[0]) examples.push(flagged[0]);
  if (greyQueue[0]) examples.push(greyQueue[0]);
  if (flagged[1]) examples.push(flagged[1]);
  examples.push(...greyQueue.slice(1));
  return examples.slice(0, 4);
}

export interface EarningsStrip {
  entries: UpcomingEarning[];
  /** How far ahead it looks: a week, or two when the week is quiet. */
  days: 7 | 14;
}

/**
 * The 6–8 best-known companies reporting in the next seven days, by date.
 * If they fall on fewer than three days, it looks two weeks ahead instead,
 * so the strip isn't nearly empty.
 */
export function pickEarningsStrip(upcoming: UpcomingEarning[], max = 8): EarningsStrip {
  const within = (days: number) => {
    const first = isoDay(0);
    const last = isoDay(days - 1);
    return upcoming
      .filter((e) => e.date >= first && e.date <= last)
      .slice(0, max) // already best known first
      .sort((a, b) => a.date.localeCompare(b.date) || byRank(a, b));
  };
  const week = within(7);
  if (new Set(week.map((e) => e.date)).size >= 3) return { entries: week, days: 7 };
  return { entries: within(14), days: 14 };
}
