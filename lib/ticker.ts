// What a ticker may look like anywhere we take one from a URL or a request:
// TSLA, BRK.B, RDS-A. Upper-cased first.
export const TICKER_PATTERN = /^[A-Z0-9.-]{1,10}$/;

export function cleanTicker(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const ticker = raw.trim().toUpperCase();
  return TICKER_PATTERN.test(ticker) ? ticker : null;
}
