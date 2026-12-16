import type { Metadata } from "next";
import Navbar from "@/components/Navbar";
import CanaryKey from "@/components/CanaryKey";
import Descent from "@/components/Descent";
import EarningsWeek from "@/components/EarningsWeek";
import FlyingCanaryIntro from "@/components/FlyingCanaryIntro";
import HeroCheck from "@/components/HeroCheck";
import IntelStory from "@/components/IntelStory";
import AccountCount from "@/components/AccountCount";
import NumberedRows from "@/components/NumberedRows";
import { ClosingSection, H1 } from "@/components/PublicPage";
import SiteFooter from "@/components/SiteFooter";
import { CANARY_MEANING } from "@/lib/canary";
import { getIntelCloses } from "@/lib/intelCloses";
import {
  getUpcomingEarnings,
  pickEarningsStrip,
  pickHeroExamples,
} from "@/lib/upcomingEarnings";

export const metadata: Metadata = {
  title: "Canary — Know before it moves",
  description:
    "Canary watches the stocks you hold and tells you before their earnings, so you don't miss the dates that matter.",
  // Replaces the layout's openGraph wholesale (no deep merge), so title and
  // siteName are repeated here.
  openGraph: {
    title: "Canary — Know before it moves",
    description:
      "Canary watches the stocks you hold and tells you before their earnings, so you don't miss the dates that matter.",
    siteName: "Canary",
  },
};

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

export default async function Home() {
  // Both cached (the Intel history for a day, the earnings calendar for an
  // hour), so the page is rebuilt at most hourly and visitors cost nothing.
  const [closes, upcoming] = await Promise.all([getIntelCloses(), getUpcomingEarnings()]);
  const examples = upcoming ? pickHeroExamples(upcoming) : [];

  return (
    <Descent anchor="why">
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
              <h1 className={`${H1} mb-6`}>
                Know before
                <br />
                it moves.
              </h1>
              <p className="max-w-[46ch] font-body text-base sm:text-lg text-text-secondary leading-relaxed">
                I&apos;m Diogo. I&apos;ve traded since I was 13, and I kept missing the dates that
                mattered. Canary watches what you hold and tells you before it&apos;s too late.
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
      <ClosingSection title="Don't find out the day after." />

      <SiteFooter credit={<AccountCount className="ml-3" />} />
    </Descent>
  );
}
