import type { Metadata } from "next";
import CanaryIcon from "@/components/CanaryIcon";
import Descent from "@/components/Descent";
import Navbar from "@/components/Navbar";
import {
  CONTAINER,
  ClosingSection,
  H2,
  PageHero,
  SECTION_PAD,
  SectionLabel,
} from "@/components/PublicPage";
import SiteFooter from "@/components/SiteFooter";
import { CANARY_MEANING, CANARY_ORDER } from "@/lib/canary";
import type { CanaryStatus } from "@/types";

const DESCRIPTION =
  "How Canary watches the stocks you hold, what its four colours mean, and why it never tells you to buy or sell.";

export const metadata: Metadata = {
  title: "How it works",
  description: DESCRIPTION,
  // Replaces the layout's openGraph wholesale (no deep merge), so title and
  // siteName are repeated here.
  openGraph: { title: "How it works", description: DESCRIPTION, siteName: "Canary" },
};

// Each step has its canary: grey when a stock has just been added and there's
// nothing to say yet, all four colours while it watches, green when you're
// the one deciding.
const STEPS: {
  number: string;
  title: string;
  body: string;
  canary: CanaryStatus | "all";
}[] = [
  {
    number: "01",
    title: "Add what you hold",
    body: "Type the stocks you own, and what you paid if you want your P&L. That's all it needs.",
    canary: "grey",
  },
  {
    number: "02",
    title: "Your canary watches",
    body: "Every time you open Canary, it checks each stock: when it next reports earnings, and how far it has moved from what you paid. Its colour tells you which ones need a look.",
    canary: "all",
  },
  {
    number: "03",
    title: "You make the decision",
    body: "Canary never tells you to buy or sell. It gives you the dates, the numbers and the tools to check them. The decision is yours.",
    canary: "green",
  },
];

// Step 2: the four colours, what each means and what sets it off.
function AllColours() {
  return (
    <ul className="flex flex-col gap-4">
      {CANARY_ORDER.map((status) => {
        const { label, shortRule } = CANARY_MEANING[status];
        return (
          <li key={status} className="flex items-start gap-3">
            <CanaryIcon status={status} size={32} pulse={false} className="shrink-0 -mt-1" />
            <div className="min-w-0">
              <p className="font-mono text-xs leading-5 text-text-primary">{label}</p>
              {shortRule && (
                <p className="font-body text-xs text-text-secondary leading-snug">
                  {shortRule.charAt(0).toUpperCase() + shortRule.slice(1)}
                </p>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default function HowItWorksPage() {
  return (
    <Descent>
      <Navbar />

      <PageHero title="Built around one idea." canary="yellow">
        <p>
          I didn&apos;t miss Intel&apos;s best day in decades for lack of information. I missed it
          because I wasn&apos;t looking on the right day. Canary is built to look for you.
        </p>
      </PageHero>

      {/* ── The problem ── */}
      <section className="border-t border-border">
        <div className={`${CONTAINER} ${SECTION_PAD} grid md:grid-cols-2 gap-10 md:gap-16 items-start`}>
          <p className="font-display italic text-3xl sm:text-4xl text-text-primary leading-tight">
            &ldquo;You did your research. You bought the stock. Then life happened.&rdquo;
          </p>
          <div className="font-body text-base sm:text-lg text-text-secondary leading-relaxed flex flex-col gap-4 max-w-[52ch]">
            <p>
              Earnings come round. News breaks overnight. A stock you forgot about moves 20% while
              you weren&apos;t looking. Not because you chose badly, but because you stopped
              watching.
            </p>
            <p>Canary is for that. It doesn&apos;t tell you what to do. It tells you when to look.</p>
          </div>
        </div>
      </section>

      {/* ── The three steps ── */}
      <section className="border-t border-border">
        <div className={`${CONTAINER} ${SECTION_PAD}`}>
          <SectionLabel as="h2">How it works</SectionLabel>
          <ol className="border-t border-border">
            {STEPS.map((step) => (
              <li
                key={step.number}
                className="grid gap-y-5 md:grid-cols-[14rem_minmax(0,2fr)_minmax(0,3fr)] md:gap-x-10 py-10 sm:py-14 border-b border-border"
              >
                {/* Beside the step from a tablet up; after its text on a phone. */}
                <div className="order-last md:order-none">
                  {step.canary === "all" ? (
                    <AllColours />
                  ) : (
                    <CanaryIcon status={step.canary} size={72} pulse={false} />
                  )}
                </div>
                <h3 className="font-display font-normal text-3xl sm:text-4xl text-text-primary leading-tight">
                  <span className="block mb-2 font-mono text-sm tabular-nums text-gold-ink">
                    {step.number}
                  </span>
                  {step.title}
                </h3>
                <p className="md:pt-7 font-body text-base sm:text-lg text-text-secondary leading-relaxed max-w-[52ch]">
                  {step.body}
                </p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── What it isn't ── */}
      <section className="border-t border-border">
        <div className={`${CONTAINER} ${SECTION_PAD}`}>
          <h2 className={`${H2} max-w-[18ch]`}>A watching tool, not a trading tool.</h2>
          <div className="mt-8 max-w-[56ch] font-body text-base sm:text-lg text-text-secondary leading-relaxed flex flex-col gap-4">
            <p>
              Most trading apps make money when you trade more, so they push you to. Canary
              doesn&apos;t.
            </p>
            <p>
              You do the research. Canary makes sure you don&apos;t miss the date it was for.
            </p>
          </div>
        </div>
      </section>

      <ClosingSection title="See what your canary says." />

      <SiteFooter />
    </Descent>
  );
}
