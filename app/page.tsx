import type { Metadata } from "next";
import Button from "@/components/Button";
import Navbar from "@/components/Navbar";
import CanaryKey from "@/components/CanaryKey";
import Descent from "@/components/Descent";
import EarningsWeek from "@/components/EarningsWeek";
import FlyingCanaryIntro from "@/components/FlyingCanaryIntro";
import HeroCheck from "@/components/HeroCheck";
import IntelStory from "@/components/IntelStory";
import NumberedRows from "@/components/NumberedRows";
import SiteFooter from "@/components/SiteFooter";
import { CANARY_MEANING } from "@/lib/canary";
import type { DailyClose } from "@/lib/intelStory";
import {
  getUpcomingEarnings,
  pickEarningsStrip,
  pickHeroExamples,
} from "@/lib/upcomingEarnings";

export const metadata: Metadata = {
  title: "Canary — Know before it moves",
  description:
    "Canary watches your portfolio and warns you before earnings, crashes and key events. Built for retail traders who want intelligence without the noise.",
  // Replaces the layout's openGraph wholesale (no deep merge), so title and
  // siteName are repeated here.
  openGraph: {
    title: "Canary — Know before it moves",
    description:
      "Canary watches your portfolio and warns you before earnings, crashes and key events. Built for retail traders who want intelligence without the noise.",
    siteName: "Canary",
  },
};

const INTC_HISTORY_URL =
  "https://financialmodelingprep.com/stable/historical-price-eod/light?symbol=INTC&from=2026-01-01&to=2026-05-31";

const meaning = (status: "red" | "yellow" | "green") =>
  CANARY_MEANING[status].label.toLowerCase();

const CAPABILITIES = [
  {
    number: "01",
    title: "Canary warnings",
    body: `Every stock you hold gets a canary. Red means ${meaning("red")}, yellow means ${meaning("yellow")}, green means ${meaning("green")}. Checked every time you open the app.`,
  },
  {
    number: "02",
    title: "Briefings on your numbers",
    body: "A short memo built from what you actually paid and how much you hold. Not generic market commentary.",
  },
  {
    number: "03",
    title: "Tools to decide yourself",
    body: "DCF and DDM valuation, a research guide, and a pre-trade checklist. Canary never tells you to buy or sell.",
  },
];

// Returns null on failure: the story still reads without the chart.
async function getIntelCloses(): Promise<DailyClose[] | null> {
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

export default async function Home() {
  // Both cached (the Intel history for a day, the earnings calendar for an
  // hour), so the page is rebuilt at most hourly and visitors cost nothing.
  const [closes, upcoming] = await Promise.all([getIntelCloses(), getUpcomingEarnings()]);
  const examples = upcoming ? pickHeroExamples(upcoming) : [];

  return (
    <Descent>
      {/* Flying canary intro — a fixed overlay above the page; the layout below
          (navbar, hero, content) always renders normally and is unaffected. */}
      <FlyingCanaryIntro />

      <Navbar />

      {/* ── Hero ─────────────────────────────────────────────────────────── */}
      {/* Nothing fades in on load: the first example is in the HTML. The
          canary only moves once the page is running (cycling, reacting). */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-20 pb-24 lg:pt-28 lg:pb-32">
        <HeroCheck
          examples={examples}
          intro={
            <div>
              <h1 className="font-display text-4xl sm:text-5xl lg:text-7xl font-bold text-text-primary leading-tight tracking-tight mb-5">
                Know before
                <br />
                it moves.
              </h1>
              <p className="font-body text-base text-text-secondary leading-relaxed">
                Canary warns you before earnings, crashes and key events.
              </p>
            </div>
          }
        />
      </section>

      {/* ── Why this exists: the Intel trade, played back ─────────────────── */}
      <IntelStory closes={closes} />

      {/* ── What Canary does ─────────────────────────────────────────────── */}
      <section className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
          <h2 className="font-mono text-xs font-normal uppercase tracking-widest text-text-secondary mb-8">
            What Canary does
          </h2>

          <NumberedRows rows={CAPABILITIES} />
        </div>
      </section>

      {/* ── What the colours mean ────────────────────────────────────────── */}
      <section className="border-t border-border">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <h2 className="sr-only">What the canary colours mean</h2>
          <CanaryKey />
        </div>
      </section>

      {/* ── This week's earnings ─────────────────────────────────────────── */}
      {upcoming && <EarningsWeek strip={pickEarningsStrip(upcoming)} />}

      {/* ── Close ────────────────────────────────────────────────────────── */}
      <section className="on-dark bg-[#1A1A1A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 flex flex-col items-start gap-8">
          <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-white leading-tight tracking-tight text-balance">
            Don&apos;t find out the day after.
          </h2>
          <div className="flex flex-col items-start gap-4">
            <Button href="/signup">Start watching for free</Button>
            <p className="font-mono text-xs text-[#B0B0B0]">
              Free. No card needed.
            </p>
          </div>
        </div>
      </section>

      <SiteFooter />
    </Descent>
  );
}
