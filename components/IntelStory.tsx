"use client";

import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import IntelChart from "@/components/IntelChart";
import { toTime, type DailyClose } from "@/lib/intelStory";

// "Why this exists": the founder's Intel trade. On a large screen, without
// reduced motion, it plays back as you scroll: the chart holds still while
// the line draws from January, the markers and the canary land on their
// days, and each paragraph appears with its moment. Everywhere else it's the
// finished chart with the story beneath.

const DAY_MS = 24 * 60 * 60 * 1000;
const NAV_HEIGHT = 64; // the sticky navbar

// Scroll progress (0–1) → the day the line has reached. It opens with
// January already drawn (the purchase on the 27th showing), so the first
// screen has a story to it. The flat stretch holds on the sale while the
// canary turns red.
const START = "2026-01-30";
const END = "2026-05-29";
const TIMELINE: [progress: number, date: string][] = [
  [0, START],
  [0.04, START],
  [0.4, "2026-04-21"], // sold
  [0.52, "2026-04-21"],
  [0.72, "2026-04-30"], // through earnings to the peak
  [0.9, END],
  [1, END],
];
const RED_AT = 0.45;

function dayAt(progress: number): number {
  for (let i = 1; i < TIMELINE.length; i++) {
    const [p1, d1] = TIMELINE[i];
    if (progress <= p1) {
      const [p0, d0] = TIMELINE[i - 1];
      const share = p1 === p0 ? 1 : (progress - p0) / (p1 - p0);
      const time = toTime(d0) + share * (toTime(d1) - toTime(d0));
      return Math.floor(time / DAY_MS) * DAY_MS;
    }
  }
  return toTime(END);
}

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[0.92em] tabular-nums whitespace-nowrap">{children}</span>;
}

// The story in four moments, each shown when the replay reaches it.
const BEATS: { at: string | number; text: React.ReactNode }[] = [
  { at: "2026-01-27", text: <>I bought Intel in January.</> },
  {
    at: "2026-04-21",
    text: (
      <>
        I sold it on <Figure>21 April</Figure>, up <Figure>50%</Figure>. I was happy with that.
      </>
    ),
  },
  {
    at: "2026-04-24",
    text: (
      <>
        Two days later Intel reported earnings. The next day the stock rose about{" "}
        <Figure>24%</Figure>, its biggest one-day gain since <Figure>1987</Figure>.
      </>
    ),
  },
  {
    at: 0.84,
    text: (
      <>
        I hadn&apos;t looked at the date. A tool that knew what I held would have told me. So I
        built one.
      </>
    ),
  },
];

function Heading() {
  return (
    <>
      <p className="font-mono text-xs uppercase tracking-widest text-text-secondary mb-5">
        Why this exists
      </p>
      <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-text-primary leading-tight tracking-tight text-balance">
        I sold Intel two days before earnings.
      </h2>
    </>
  );
}

function SignOff() {
  return <p className="font-mono text-xs text-text-secondary">— Diogo, founder</p>;
}

export default function IntelStory({ closes }: { closes: DailyClose[] | null }) {
  const reduce = useReducedMotion();
  const sectionRef = useRef<HTMLElement>(null);
  const [replay, setReplay] = useState(false);
  const [progress, setProgress] = useState(0);
  const [cursor, setCursor] = useState(() => toTime(START));

  // Only on a large screen, and never with reduced motion.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 1024px)");
    const update = () => setReplay(wide.matches && !reduce && Boolean(closes));
    update();
    wide.addEventListener("change", update);
    return () => wide.removeEventListener("change", update);
  }, [reduce, closes]);

  useEffect(() => {
    if (!replay) return;
    let frame = 0;
    function measure() {
      frame = 0;
      const box = sectionRef.current?.getBoundingClientRect();
      if (!box) return;
      const travel = box.height - (window.innerHeight - NAV_HEIGHT);
      const p = travel > 0 ? Math.min(1, Math.max(0, (NAV_HEIGHT - box.top) / travel)) : 1;
      // Rounded so a scroll doesn't re-render for nothing.
      setProgress(Math.round(p * 200) / 200);
      setCursor(dayAt(p));
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [replay]);

  if (!replay) {
    return (
      <section id="why" className="scroll-mt-16 border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
          <Heading />
          {closes && (
            <div className="mt-12">
              <IntelChart closes={closes} />
            </div>
          )}
          <div className="mt-12 max-w-[60ch] font-body text-base sm:text-lg text-text-primary leading-relaxed space-y-5">
            <p>
              {BEATS[0].text} {BEATS[1].text}
            </p>
            <p>
              {BEATS[2].text} {BEATS[3].text}
            </p>
          </div>
          <div className="mt-6">
            <SignOff />
          </div>
        </div>
      </section>
    );
  }

  const shown = (at: string | number) =>
    typeof at === "number" ? progress >= at : cursor >= toTime(at);

  return (
    <section ref={sectionRef} id="why" className="scroll-mt-16 border-t border-border h-[340vh]">
      <div className="sticky top-16 h-[calc(100vh-4rem)] flex items-center">
        <div className="max-w-6xl w-full mx-auto px-8 py-8">
          <Heading />
          {/* Top-aligned: the story's later paragraphs are already laid out
              (invisible), and centring against them pushed the chart down. */}
          <div className="mt-8 grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-12 items-start">
            <div className="relative pt-10 font-body text-lg text-text-primary leading-relaxed space-y-5">
              <p
                aria-hidden
                className="absolute top-0 font-body text-sm text-text-secondary transition-opacity duration-300"
                style={{ opacity: progress < 0.03 ? 1 : 0 }}
              >
                Scroll to play back the trade.
              </p>
              {BEATS.map((beat, i) => (
                <p
                  key={i}
                  className="transition-[opacity,transform] duration-500 ease-out"
                  style={{
                    opacity: shown(beat.at) ? 1 : 0,
                    transform: shown(beat.at) ? "none" : "translateY(8px)",
                  }}
                >
                  {beat.text}
                </p>
              ))}
              <div
                className="transition-opacity duration-500"
                style={{ opacity: shown(BEATS[3].at) ? 1 : 0 }}
              >
                <SignOff />
              </div>
            </div>
            <IntelChart
              closes={closes!}
              cursor={cursor}
              canaryRed={progress >= RED_AT}
              className="h-[min(30rem,calc(100vh-16rem))]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
