"use client";

import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from "framer-motion";
import Button from "@/components/Button";
import CanaryIcon from "@/components/CanaryIcon";
import StockSearch from "@/components/StockSearch";
import { resolveEarningsCanary } from "@/lib/canary";
import { formatMoney } from "@/lib/format";
import { rememberPendingAdd, withAdd } from "@/lib/pendingAdd";
import type { CheckDcf, StockCheckResponse } from "@/lib/stockCheck";
import type { HeroExample } from "@/lib/upcomingEarnings";
import type { CanaryStatus, StockSearchResult } from "@/types";

// The homepage hero. Left: the headline and "Type a stock you own". Right: one
// large canary. Until someone picks a stock it cycles through real examples
// (checked hourly on the server); once they pick, it turns to their stock and
// reacts: colour, reason, then our DCF line and the signup button.

const CYCLE_MS = 4000;

type Check =
  | { state: "loading"; stock: StockSearchResult; id: number }
  | { state: "done"; stock: StockSearchResult; id: number; data: StockCheckResponse }
  | { state: "limited"; stock: StockSearchResult; id: number }
  | { state: "not_found"; stock: StockSearchResult; id: number }
  | { state: "error"; stock: StockSearchResult; id: number };

// The reason in the canary's colour, in the text-safe inks.
const INK: Record<CanaryStatus, string> = {
  red: "text-urgent-ink",
  yellow: "text-gold-ink",
  green: "text-positive-ink",
  grey: "text-text-secondary",
};

// ─── The valuation line ────────────────────────────────────────────────────

type Part = { text: string; figure?: boolean };

/** Our DCF line as text runs (figures set in DM Mono). */
function dcfParts(dcf: CheckDcf, price: number | null): Part[] {
  switch (dcf.status) {
    case "ok": {
      const value = dcf.intrinsic_value;
      const parts: Part[] = [
        { text: "Our DCF model estimates " },
        { text: formatMoney(value), figure: true },
        { text: " per share." },
      ];
      if (price === null) return parts;

      // A percentage stops meaning much this far out, so say what it means.
      const ratio = price / value;
      if (ratio > 3) {
        parts.push({
          text: " Its price is far above what today's cash flow supports. The market is betting on future growth.",
        });
      } else if (ratio < 0.5) {
        parts.push({ text: " Its price is well below what today's cash flow suggests." });
      } else {
        const gap = (ratio - 1) * 100;
        const rounded = Math.round(Math.abs(gap));
        if (rounded === 0) {
          parts.push({ text: " It's trading right at that." });
        } else {
          parts.push(
            { text: " It's trading " },
            { text: `${rounded}%`, figure: true },
            { text: ` ${gap > 0 ? "above" : "below"} that.` }
          );
        }
      }
      return parts;
    }
    case "negative":
      return [{ text: "No DCF for this one. It doesn't have positive cash flow yet." }];
    case "no_data":
      return [{ text: "No DCF for this one. We don't have its cash flow figures." }];
    case "unavailable":
      return [{ text: "Our DCF estimate isn't available right now. Try again later." }];
  }
}

function DcfLine({ parts }: { parts: Part[] }) {
  return (
    <>
      {parts.map((part, i) =>
        part.figure ? (
          <span key={i} className="font-mono text-[0.94em] tabular-nums whitespace-nowrap">
            {part.text}
          </span>
        ) : (
          <span key={i}>{part.text}</span>
        )
      )}
    </>
  );
}

function LockIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true" className="shrink-0 mt-[3px]">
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

// ─── What the canary shows ─────────────────────────────────────────────────

interface Shown {
  key: string;
  ticker: string;
  name: string;
  status: CanaryStatus;
  reason: string;
}

function shownFor(check: Check | null, example: HeroExample | undefined): Shown | null {
  if (check) {
    const { stock } = check;
    const base = { key: `check-${check.id}`, ticker: stock.ticker, name: stock.company_name };
    switch (check.state) {
      case "loading":
        return { ...base, status: "grey", reason: "Checking…" };
      case "done":
        return { ...base, ...resolveEarningsCanary(check.data.next_earnings_date) };
      case "limited":
        return { ...base, status: "grey", reason: "That's a lot of checking." };
      case "not_found":
        return { ...base, status: "grey", reason: "No price found for this one." };
      case "error":
        return { ...base, status: "grey", reason: "Couldn't check this one right now." };
    }
  }
  if (!example) return null;
  return {
    key: `example-${example.ticker}`,
    ticker: example.ticker,
    name: example.name,
    ...resolveEarningsCanary(example.earnings_date),
  };
}

// ─── The hero ──────────────────────────────────────────────────────────────

export default function HeroCheck({
  intro,
  examples,
}: {
  /** The headline and subtext. */
  intro: React.ReactNode;
  examples: HeroExample[];
}) {
  const reduce = useReducedMotion();
  const canary = useAnimationControls();
  const [index, setIndex] = useState(0);
  const [check, setCheck] = useState<Check | null>(null);
  const latest = useRef(0);

  // Anything that pauses the cycle.
  const [hovering, setHovering] = useState(false);
  const [focusInside, setFocusInside] = useState(false);
  const [fieldFocused, setFieldFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const cycling =
    !check &&
    !reduce &&
    examples.length > 1 &&
    !hovering &&
    !focusInside &&
    !fieldFocused &&
    !tabHidden;

  useEffect(() => {
    if (!cycling) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % examples.length), CYCLE_MS);
    return () => clearTimeout(timer);
  }, [cycling, index, examples.length]);

  // The canary reacts: it cocks its head while checking, and hops when the
  // answer lands.
  const state = check?.state;
  useEffect(() => {
    if (reduce || !state) return;
    if (state === "loading") {
      canary.start({
        rotate: [0, -7, 5, -7, 0],
        transition: { duration: 1.4, repeat: Infinity, ease: "easeInOut" },
      });
    } else {
      canary.stop();
      canary.start({
        y: [0, -26, 0, -8, 0],
        rotate: [0, -10, 6, -2, 0],
        transition: { duration: 0.8, ease: "easeOut" },
      });
    }
  }, [state, reduce, canary]);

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
        const failed =
          res.status === 429 ? "limited" : res.status === 404 ? "not_found" : "error";
        next = { state: failed, stock, id };
      }
    } catch (err) {
      console.error("[stock-check]", err);
      next = { state: "error", stock, id };
    }
    // Only the latest pick may show, however the replies arrive.
    if (id === latest.current) setCheck(next);
  }

  const shown = shownFor(check, examples[index]);
  const parts = check?.state === "done" ? dcfParts(check.data.dcf, check.data.price) : null;
  const longTicker = (shown?.ticker.length ?? 0) > 5;
  const fade = { duration: reduce ? 0 : 0.2 };

  // What a screen reader hears once their check is back. The cycling
  // examples are never announced.
  const announcement = !check || !shown
    ? ""
    : check.state === "loading"
      ? `Checking ${shown.ticker}…`
      : `${shown.ticker}: ${shown.reason}${parts ? ` ${parts.map((p) => p.text).join("")}` : ""}`;

  return (
    <div className="grid lg:grid-cols-2 gap-14 lg:gap-16 items-start">
      <div className="flex flex-col gap-8 min-w-0">
        {intro}
        <div
          className="max-w-xl"
          onFocus={() => setFieldFocused(true)}
          onBlur={() => setFieldFocused(false)}
        >
          <StockSearch
            size="lg"
            label="Type a stock you own"
            placeholder="e.g. TSLA, Apple, NVDA"
            onSelect={run}
          />
          <p className="mt-4 font-body text-sm text-text-secondary">
            or{" "}
            <Button href="/how-it-works" kind="text" muted>
              see how it works
            </Button>
          </p>
        </div>
      </div>

      <div
        className="min-w-0 lg:pt-6"
        onPointerEnter={() => setHovering(true)}
        onPointerLeave={() => setHovering(false)}
        onFocus={() => setFocusInside(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setFocusInside(false);
        }}
      >
        <p role="status" aria-live="polite" className="sr-only">
          {announcement}
        </p>

        {shown ? (
          <div className="flex items-center gap-5 sm:gap-8">
            <motion.div animate={canary} className="shrink-0" style={{ transformOrigin: "50% 85%" }}>
              <CanaryIcon
                status={shown.status}
                smooth
                size={200}
                svgClassName="w-[120px] h-[120px] lg:w-[200px] lg:h-[200px]"
              />
            </motion.div>

            <div className="min-w-0 flex-1">
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={shown.key}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={fade}
                >
                  <p
                    className={`font-mono font-medium tracking-tight leading-none text-text-primary ${
                      longTicker ? "text-4xl lg:text-6xl" : "text-5xl lg:text-7xl"
                    }`}
                  >
                    {shown.ticker}
                  </p>
                  <p className="mt-2 font-body text-sm text-text-secondary truncate">
                    {shown.name}
                  </p>
                </motion.div>
              </AnimatePresence>
              {/* Keyed by the reason so a new one fades in. The date math can
                  differ by a day between the hourly build and the reader. */}
              <motion.p
                key={`${shown.key}-${shown.reason}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={fade}
                suppressHydrationWarning
                className={`mt-3 min-h-[3.5rem] lg:min-h-[5rem] font-display text-xl lg:text-3xl leading-snug ${INK[shown.status]}`}
              >
                {shown.reason}
              </motion.p>
            </div>
          </div>
        ) : (
          // The calendar couldn't be read: an empty canary, waiting.
          <div className="flex items-center gap-5 sm:gap-8">
            <CanaryIcon status="grey" size={200} svgClassName="w-[120px] h-[120px] lg:w-[200px] lg:h-[200px]" />
            <p className="font-display text-xl lg:text-3xl leading-snug text-text-secondary">
              Type a stock to see its canary.
            </p>
          </div>
        )}

        {/* Examples: which one is showing, and a way to pick one. */}
        {!check && examples.length > 1 && (
          <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2">
            <p className="font-body text-xs text-text-secondary">Live examples, updated hourly</p>
            <div role="group" aria-label="Example stocks" className="flex gap-4">
              {examples.map((example, i) => (
                <button
                  key={example.ticker}
                  type="button"
                  aria-pressed={i === index}
                  onClick={() => setIndex(i)}
                  className={`tap font-mono text-xs py-1 border-b-2 transition-colors duration-150 ${
                    i === index
                      ? "text-text-primary border-canary"
                      : "text-text-secondary border-transparent hover:text-text-primary"
                  }`}
                >
                  {example.ticker}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Their stock: what the canary found, then the way in. */}
        <AnimatePresence mode="wait" initial={false}>
          {check && check.state !== "loading" && (
            <motion.div
              key={check.id}
              initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.12 } }}
              transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.35, ease: "easeOut" }}
              className="mt-8 lg:pl-[232px]"
            >
              {check.state === "done" && parts && (
                <>
                  <p className="font-body text-base lg:text-lg text-text-primary leading-relaxed max-w-[44ch]">
                    <DcfLine parts={parts} />
                  </p>
                  <p className="mt-5 flex items-start gap-2 font-body text-sm text-text-secondary leading-relaxed">
                    <LockIcon />
                    See how we got there, track it, and get warned before earnings.
                  </p>
                  <div className="mt-4">
                    <SignupButton stock={check.stock} />
                  </div>
                </>
              )}
              {check.state === "limited" && (
                <>
                  <p className="font-body text-base lg:text-lg text-text-primary leading-relaxed">
                    Create a free account to keep going.
                  </p>
                  <div className="mt-4">
                    <SignupButton stock={check.stock} />
                  </div>
                </>
              )}
              {(check.state === "not_found" || check.state === "error") && (
                <p className="font-body text-base text-text-secondary leading-relaxed">
                  {check.state === "not_found"
                    ? "Check the ticker, or try another stock."
                    : "Try again in a moment."}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
