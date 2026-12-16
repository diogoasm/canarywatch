"use client";

import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from "react";
import CanaryIcon from "@/components/CanaryIcon";
import { formatMoney } from "@/lib/format";
import {
  CHART_COLORS,
  EARNINGS_LABEL,
  findStory,
  formatDay,
  toTime,
  type DailyClose,
} from "@/lib/intelStory";

// The founder's Intel trade, Jan–May 2026. Played as a replay by the story
// section (`cursor` is how far the line has got), or drawn finished.

// The trade prices are the real fills, not the closes, so these labels sit a
// few cents off the line they mark.
const BOUGHT_LABEL = "Bought $43.84";
const SOLD_LABEL = "Sold $65.72 · +50%";
const PEAK_NOTE = "about a week later";
export const CANARY_LABEL = "Earnings in 2 days";

const MONTHS = [
  { label: "Jan", start: "2026-01-01" },
  { label: "Feb", start: "2026-02-01" },
  { label: "Mar", start: "2026-03-01" },
  { label: "Apr", start: "2026-04-01" },
  { label: "May", start: "2026-05-01" },
];

// Ink, greys and rules follow the page's descent (globals.css), with the
// light-page colours as the fallback. The marks keep their own colours.
const INK = "var(--ink, #1A1A1A)";
const GREY = "var(--ink-2, #6B6B6B)";
const RED_INK = "var(--ink-red, #C42B2B)";
const RULE = "var(--rule, #E8E4DC)";
const HALO = "var(--bg, #F7F5F0)";
const { green: GREEN, canary: CANARY, red: RED } = CHART_COLORS;
const MARK_GREY = "#8C877E";

const PAD_TOP = 28;
const PAD_BOTTOM = 28;

function Dot({ color }: { color: string }) {
  return <span className="block w-2 h-2 rounded-full mx-auto" style={{ backgroundColor: color }} />;
}

export default function IntelChart({
  closes,
  cursor,
  canaryRed = true,
  className = "h-60 sm:h-[26rem]",
}: {
  closes: DailyClose[];
  /** The last day drawn (ms). Leave out for the finished chart. */
  cursor?: number;
  /** The canary at the sale has turned red. */
  canaryRed?: boolean;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const clipId = `intel-clip-${useId().replace(/:/g, "")}`;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  // Drawn at real pixel size rather than a scaled viewBox, so the stroke and
  // the labels stay the same size on every screen.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize({ width, height });
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  const story = useMemo(() => findStory(closes), [closes]);
  if (!story) return null;

  const { bought, sold, earnings, peak, mayHigh } = story;
  const peakPrice = formatMoney(peak.close);
  const mayLabel = `${formatMoney(mayHigh.close)} by ${formatDay(mayHigh.date)}`;
  const t = cursor ?? Infinity;
  const reached = (date: string) => t >= toTime(date);
  const finished = cursor === undefined || t >= toTime(closes[closes.length - 1].date);

  const legend = [
    { day: formatDay(bought.date), label: BOUGHT_LABEL, mark: <Dot color={GREEN} /> },
    { day: formatDay(sold.date), label: SOLD_LABEL, mark: <Dot color={CANARY} /> },
    {
      day: formatDay(sold.date),
      label: `Canary: ${CANARY_LABEL.toLowerCase()}`,
      mark: <CanaryIcon status="red" size={14} pulse={false} className="mx-auto" />,
    },
    {
      day: formatDay(earnings.date),
      label: EARNINGS_LABEL,
      mark: <span className="block w-px h-3 mx-auto bg-urgent" />,
    },
    { day: formatDay(peak.date), label: `${peakPrice} ${PEAK_NOTE}`, mark: <Dot color={MARK_GREY} /> },
    { day: formatDay(mayHigh.date), label: mayLabel, mark: <Dot color={MARK_GREY} /> },
  ];

  function renderChart(width: number, height: number) {
    // While it plays, the price scale fits what's been drawn so far, so the
    // early months fill the chart and the scale opens up as the price climbs.
    const drawn =
      cursor === undefined ? closes : closes.filter((c, i) => i === 0 || toTime(c.date) <= t);
    const prices = drawn.map((c) => c.close);
    const low = Math.min(...prices) * 0.9;
    const top = Math.max(...prices);
    // Room above the line for the canary that lands on the sale.
    const high = cursor === undefined ? top : top + (top - low) * 0.15;
    const start = toTime(closes[0].date);
    const end = toTime(closes[closes.length - 1].date);
    const baseline = height - PAD_BOTTOM;

    const xAt = (time: number) => Math.max(0, ((time - start) / (end - start)) * width);
    const x = (date: string) => xAt(toTime(date));
    const y = (price: number) => PAD_TOP + ((high - price) / (high - low)) * (baseline - PAD_TOP);
    // 1px lines land on a half pixel, or they blur across two.
    const crisp = (value: number) => Math.round(value) + 0.5;

    const line = closes
      .map((c, i) => `${i ? "L" : "M"}${x(c.date).toFixed(1)} ${y(c.close).toFixed(1)}`)
      .join("");

    // Marks fade in as the replay reaches them.
    const appear = (on: boolean): CSSProperties => ({
      opacity: on ? 1 : 0,
      transition: "opacity 300ms ease-out",
    });

    const earningsX = crisp(x(earnings.date));
    const soldX = x(sold.date);
    const soldY = y(sold.close);
    const peakX = x(peak.date);
    const peakY = y(peak.close);
    const mayX = x(mayHigh.date);
    const mayY = y(mayHigh.close);
    const drawnTo = finished ? width : xAt(Math.min(t, end));
    const head = [...closes].reverse().find((c) => toTime(c.date) <= t);

    const dot = (cx: number, cy: number, fill: string) => (
      <circle cx={cx} cy={cy} r={4} style={{ fill, stroke: HALO }} strokeWidth={2} />
    );

    return (
      <>
        <svg width={width} height={height} aria-hidden className="block overflow-visible">
          <defs>
            <clipPath id={clipId}>
              <rect x={-6} y={-6} width={drawnTo + 6} height={height + 12} />
            </clipPath>
          </defs>
          <line x1={0} x2={width} y1={crisp(baseline)} y2={crisp(baseline)} style={{ stroke: RULE }} />
          {MONTHS.map((month) => (
            <text key={month.label} x={x(month.start)} y={height - 6} fontSize={11} style={{ fill: GREY }} className="font-mono">
              {month.label}
            </text>
          ))}

          {/* What selling early cost: from the sale up to the peak. */}
          <rect
            x={soldX}
            y={peakY}
            width={peakX - soldX}
            height={soldY - peakY}
            fill={RED}
            fillOpacity={0.12}
            style={appear(reached(peak.date))}
          />

          <line x1={earningsX} x2={earningsX} y1={0} y2={baseline} stroke={RED} style={appear(reached(earnings.date))} />

          <path
            d={line}
            fill="none"
            style={{ stroke: INK }}
            strokeWidth={1.5}
            strokeLinejoin="round"
            clipPath={`url(#${clipId})`}
          />

          {/* The head of the line while it's drawing. */}
          {!finished && head && reached(closes[0].date) && (
            <circle cx={x(head.date)} cy={y(head.close)} r={3} style={{ fill: INK }} />
          )}

          <g style={appear(reached(bought.date))}>{dot(x(bought.date), y(bought.close), GREEN)}</g>
          <g style={appear(reached(sold.date))}>{dot(soldX, soldY, CANARY)}</g>
          <g style={appear(reached(peak.date))}>{dot(peakX, peakY, MARK_GREY)}</g>
          <g style={appear(reached(mayHigh.date))}>{dot(mayX, mayY, MARK_GREY)}</g>

          {/* Three of the markers sit within 8 days of each other, so on narrower
              screens these give way to the legend below the chart. */}
          <g fontSize={11} style={{ fill: INK }} className="hidden md:block font-mono tabular-nums">
            <text x={x(bought.date) + 10} y={y(bought.close) + 18} style={appear(reached(bought.date))}>
              {BOUGHT_LABEL}
            </text>
            {/* Below and right of the sale: the line peaks just before it and
                climbs just after it, but never passes under it. */}
            <text x={soldX + 10} y={soldY + 18} style={appear(reached(sold.date))}>
              {SOLD_LABEL}
            </text>
            <text x={earningsX - 6} y={12} textAnchor="end" style={{ ...appear(reached(earnings.date)), fill: RED_INK }}>
              {EARNINGS_LABEL}
            </text>
            {/* The line keeps climbing through May, so the only clear space
                beside the peak is underneath it. */}
            <text x={peakX + 10} y={peakY + 18} style={appear(reached(peak.date))}>
              <tspan>{peakPrice}</tspan>
              <tspan x={peakX + 10} dy={14} style={{ fill: GREY }}>
                {PEAK_NOTE}
              </tspan>
            </text>
            <text x={mayX} y={mayY - 12} textAnchor="middle" style={appear(reached(mayHigh.date))}>
              {mayLabel}
            </text>
          </g>
        </svg>

        {/* The canary that would have warned: it lands on the sale, then
            turns red two days before earnings. */}
        <div
          className="absolute flex items-center gap-2 pointer-events-none"
          style={{
            right: width - soldX - 14,
            top: soldY - 70,
            ...appear(reached(sold.date)),
          }}
        >
          <span
            className="hidden md:block font-mono text-[11px] tabular-nums whitespace-nowrap"
            style={{ color: RED_INK, opacity: canaryRed ? 1 : 0, transition: "opacity 300ms ease-out" }}
          >
            {CANARY_LABEL}
          </span>
          <CanaryIcon status={canaryRed ? "red" : "grey"} smooth size={28} />
        </div>
      </>
    );
  }

  return (
    <figure>
      <figcaption className="sr-only">
        Intel&apos;s daily closing price, January to May 2026.{" "}
        {legend.map((row) => `${row.day}: ${row.label}.`).join(" ")}
      </figcaption>
      <div ref={boxRef} className={`relative ${className}`}>
        {size && renderChart(size.width, size.height)}
      </div>
      <ul aria-hidden className="md:hidden mt-4 font-mono text-[11px] tabular-nums text-text-primary">
        {legend.map((row) => (
          <li key={row.label} className="grid grid-cols-[1rem_3.5rem_minmax(0,1fr)] items-center gap-x-2 py-1">
            {row.mark}
            <span className="text-text-secondary">{row.day}</span>
            <span>{row.label}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
