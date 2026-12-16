"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Button from "@/components/Button";
import CanaryIcon from "@/components/CanaryIcon";
import StockSearch from "@/components/StockSearch";
import { resolveEarningsCanary } from "@/lib/canary";
import { formatMoney } from "@/lib/format";
import { rememberPendingAdd, withAdd } from "@/lib/pendingAdd";
import type { CheckDcf, StockCheckResponse } from "@/lib/stockCheck";
import type { CanaryStatus, StockSearchResult } from "@/types";

// The homepage hero's "Type a stock you own": pick a stock, see its canary
// and our DCF estimate, then create an account to keep it. No account needed
// to check; the stock follows them through signup (lib/pendingAdd.ts).

type Check =
  | { state: "loading"; stock: StockSearchResult; id: number }
  | { state: "done"; stock: StockSearchResult; id: number; data: StockCheckResponse }
  | { state: "limited"; stock: StockSearchResult; id: number }
  | { state: "not_found"; stock: StockSearchResult; id: number }
  | { state: "error"; stock: StockSearchResult; id: number };

// The rule beside the result takes the canary's colour (the icon and the
// words say it too); the reason uses the text-safe inks, as on the watchlist.
const BAR: Record<CanaryStatus, string> = {
  red: "border-urgent",
  yellow: "border-canary",
  green: "border-positive",
  grey: "border-[#C4C0B8]",
};
const INK: Record<CanaryStatus, string> = {
  red: "text-urgent-ink",
  yellow: "text-gold-ink",
  green: "text-positive-ink",
  grey: "text-text-secondary",
};

function Figure({ children }: { children: React.ReactNode }) {
  return (
    <span className="font-mono text-[0.94em] tabular-nums whitespace-nowrap">
      {children}
    </span>
  );
}

function DcfLine({ dcf, price }: { dcf: CheckDcf; price: number | null }) {
  switch (dcf.status) {
    case "ok": {
      const value = dcf.intrinsic_value;
      const gap = price !== null ? ((price - value) / value) * 100 : null;
      const rounded = gap !== null ? Math.round(Math.abs(gap)) : null;
      return (
        <>
          Our DCF model estimates <Figure>{formatMoney(value)}</Figure> per
          share.
          {gap !== null && rounded !== null && (
            <>
              {" "}
              {rounded === 0 ? (
                "It's trading right at that."
              ) : (
                <>
                  It&apos;s trading{" "}
                  <Figure>{rounded.toLocaleString("en-US")}%</Figure>{" "}
                  {gap > 0 ? "above" : "below"} that.
                </>
              )}
            </>
          )}
        </>
      );
    }
    case "negative":
      return <>No DCF for this one. It doesn&apos;t have positive cash flow yet.</>;
    case "no_data":
      return <>No DCF for this one. We don&apos;t have its cash flow figures.</>;
    case "unavailable":
      return <>Our DCF estimate isn&apos;t available right now. Try again later.</>;
  }
}

function LockIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 14 14"
      fill="none"
      aria-hidden="true"
      className="shrink-0 mt-[3px]"
    >
      <rect x="2.5" y="6" width="9" height="6.5" rx="1.25" stroke="currentColor" strokeWidth="1.25" />
      <path d="M4.5 6V4.5a2.5 2.5 0 015 0V6" stroke="currentColor" strokeWidth="1.25" />
    </svg>
  );
}

function SignupButton({ stock }: { stock: StockSearchResult }) {
  return (
    <Button
      href={withAdd("/signup", stock.ticker)}
      onClick={() => rememberPendingAdd(stock.ticker, "signup", stock.company_name)}
    >
      Create free account
    </Button>
  );
}

function StockName({ stock }: { stock: StockSearchResult }) {
  return (
    <p className="flex items-baseline gap-2 min-w-0">
      <span className="font-mono text-base font-bold text-text-primary">
        {stock.ticker}
      </span>
      <span className="font-body text-sm text-text-secondary truncate">
        {stock.company_name}
      </span>
    </p>
  );
}

function Result({ check }: { check: Check }) {
  const { stock } = check;

  if (check.state === "loading") {
    return (
      <div className="border-l-2 border-border pl-4 sm:pl-5 py-1">
        <p className="sr-only">Checking {stock.ticker}…</p>
        <div aria-hidden="true" className="flex items-start gap-3">
          <span className="w-[22px] h-[22px] rounded-full bg-border animate-pulse shrink-0" />
          <div className="flex-1 space-y-2 pt-0.5">
            <StockName stock={stock} />
            <span className="block h-3.5 w-36 bg-border/80 animate-pulse" />
          </div>
        </div>
        <span aria-hidden="true" className="block mt-5 h-3.5 w-full max-w-sm bg-border/80 animate-pulse" />
        <span aria-hidden="true" className="block mt-2 h-3.5 w-2/3 max-w-[16rem] bg-border/80 animate-pulse" />
      </div>
    );
  }

  if (check.state === "limited") {
    return (
      <div className="border-l-2 border-canary pl-4 sm:pl-5 py-1">
        <p className="font-body text-base text-text-primary leading-relaxed">
          That&apos;s a lot of checking. Create a free account to keep going.
        </p>
        <div className="mt-4">
          <SignupButton stock={stock} />
        </div>
      </div>
    );
  }

  if (check.state === "not_found" || check.state === "error") {
    return (
      <div className="border-l-2 border-border pl-4 sm:pl-5 py-1">
        <StockName stock={stock} />
        <p className="mt-1 font-body text-sm text-text-secondary">
          {check.state === "not_found"
            ? "We couldn't find a price for this one. Try another stock."
            : "Couldn't check this one right now. Try again in a moment."}
        </p>
      </div>
    );
  }

  const { data } = check;
  const { status, reason } = resolveEarningsCanary(data.next_earnings_date);

  return (
    <div className={`border-l-2 ${BAR[status]} pl-4 sm:pl-5 py-1`}>
      <div className="flex items-start gap-3">
        <CanaryIcon status={status} size={22} className="shrink-0" />
        <div className="min-w-0">
          <StockName stock={stock} />
          <p className={`font-body text-sm ${INK[status]}`}>{reason}</p>
        </div>
      </div>

      <p className="mt-4 font-body text-base text-text-primary leading-relaxed max-w-[52ch]">
        <DcfLine dcf={data.dcf} price={data.price} />
      </p>

      <div className="mt-5 pt-5 border-t border-border">
        <p className="flex items-start gap-2 font-body text-sm text-text-secondary leading-relaxed">
          <LockIcon />
          See how we got there, track it, and get warned before earnings.
        </p>
        <div className="mt-4">
          <SignupButton stock={stock} />
        </div>
      </div>
    </div>
  );
}

export default function StockCheck() {
  const reduce = useReducedMotion();
  const [check, setCheck] = useState<Check | null>(null);
  const latest = useRef(0);

  async function run(stock: StockSearchResult) {
    const id = ++latest.current;
    setCheck({ state: "loading", stock, id });

    let next: Check;
    try {
      const res = await fetch(`/api/stock/check?ticker=${encodeURIComponent(stock.ticker)}`);
      if (res.ok) {
        next = { state: "done", stock, id, data: (await res.json()) as StockCheckResponse };
      } else {
        if (res.status !== 429 && res.status !== 404) {
          console.error("[stock-check]", res.status, await res.text().catch(() => ""));
        }
        const state =
          res.status === 429 ? "limited" : res.status === 404 ? "not_found" : "error";
        next = { state, stock, id };
      }
    } catch (err) {
      console.error("[stock-check]", err);
      next = { state: "error", stock, id };
    }
    // Only the latest pick may show, however the replies arrive.
    if (id === latest.current) setCheck(next);
  }

  return (
    <div className="max-w-xl">
      <StockSearch
        size="lg"
        label="Type a stock you own"
        placeholder="e.g. TSLA, Apple, NVDA"
        onSelect={run}
      />

      {/* Announced when it changes; quiet while it's loading. */}
      <div aria-live="polite" aria-busy={check?.state === "loading"}>
        <AnimatePresence mode="wait" initial={false}>
          {check && (
            <motion.div
              key={check.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.12 } }}
              transition={{ duration: reduce ? 0 : 0.35, ease: "easeOut" }}
              className="mt-6"
            >
              <motion.div
                key={check.state}
                initial={{ opacity: check.state === "loading" ? 1 : 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: reduce ? 0 : 0.25 }}
              >
                <Result check={check} />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <p className="mt-4 font-body text-sm text-text-secondary">
        or{" "}
        <Button href="/how-it-works" kind="text" muted>
          see how it works
        </Button>
      </p>
    </div>
  );
}
