import { cleanTicker } from "@/lib/ticker";

// The stock someone checked on the homepage, kept in this browser until it's
// on their watchlist. Signup also copies it into the account's metadata, so
// it survives confirming the email on another device. Browser only.

const KEY = "canary.pendingAdd";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export type PendingVia = "signup" | "login";

export interface PendingAdd {
  ticker: string;
  company_name: string | null;
  via: PendingVia;
}

export function readPendingAdd(): PendingAdd | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw) as Partial<PendingAdd> & { at?: number };
    const ticker = cleanTicker(saved.ticker);
    if (!ticker || !saved.at || Date.now() - saved.at > MAX_AGE_MS) {
      window.localStorage.removeItem(KEY);
      return null;
    }
    return {
      ticker,
      company_name: typeof saved.company_name === "string" ? saved.company_name : null,
      via: saved.via === "login" ? "login" : "signup",
    };
  } catch {
    return null;
  }
}

/** Keeps the company name if the same ticker was already saved with one. */
export function rememberPendingAdd(
  ticker: string,
  via: PendingVia,
  companyName?: string | null
): PendingAdd {
  const previous = readPendingAdd();
  const pending: PendingAdd = {
    ticker,
    company_name:
      companyName ?? (previous?.ticker === ticker ? previous.company_name : null),
    via,
  };
  try {
    window.localStorage.setItem(KEY, JSON.stringify({ ...pending, at: Date.now() }));
  } catch {
    // Private mode or storage blocked: the URL and the account metadata
    // still carry the ticker.
  }
  return pending;
}

export function forgetPendingAdd() {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

/** "/signup?add=TSLA" and friends. */
export function withAdd(path: string, ticker: string | null | undefined): string {
  return ticker ? `${path}?add=${encodeURIComponent(ticker)}` : path;
}
