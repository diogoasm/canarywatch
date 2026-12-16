import type { DailyClose } from "@/lib/intelStory";

// Intel's daily closes for the founder's trade, January to May 2026, for the
// homepage story and the April entry on /story. One FMP call a day at most:
// both pages ask for the same URL, so they share the cached response.

const INTC_HISTORY_URL =
  "https://financialmodelingprep.com/stable/historical-price-eod/light?symbol=INTC&from=2026-01-01&to=2026-05-31";

/** Null on failure: the story still reads without the chart. */
export async function getIntelCloses(): Promise<DailyClose[] | null> {
  const apiKey = process.env.FMP_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(`${INTC_HISTORY_URL}&apikey=${apiKey}`, {
      next: { revalidate: 86400 }, // history never changes
    });
    if (!res.ok) return null;

    const data: unknown = await res.json();
    if (!Array.isArray(data)) return null;

    // The light endpoint calls the close `price` and lists newest first.
    return (data as { date: string; price: number }[])
      .map(({ date, price }) => ({ date, close: price }))
      .sort((a, b) => a.date.localeCompare(b.date));
  } catch {
    return null;
  }
}
