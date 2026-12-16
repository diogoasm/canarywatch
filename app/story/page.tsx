import type { Metadata } from "next";
import AccountCount from "@/components/AccountCount";
import { buttonClasses } from "@/components/Button";
import CanaryIcon from "@/components/CanaryIcon";
import Descent from "@/components/Descent";
import IntelChart from "@/components/IntelChart";
import Navbar from "@/components/Navbar";
import { CONTAINER, PageHero, SECTION_PAD } from "@/components/PublicPage";
import SiteFooter from "@/components/SiteFooter";
import { getIntelCloses } from "@/lib/intelCloses";

const DESCRIPTION =
  "A build log: from paper trading at 13 to selling Intel two days before earnings, and building Canary.";

export const metadata: Metadata = {
  title: "How Canary was built",
  description: DESCRIPTION,
  openGraph: { title: "How Canary was built", description: DESCRIPTION, siteName: "Canary" },
};

const LINKEDIN = "https://www.linkedin.com/in/diogo-sousa-martins/";

function Figure({ children }: { children: React.ReactNode }) {
  return <span className="font-mono text-[0.92em] tabular-nums whitespace-nowrap">{children}</span>;
}

interface Entry {
  date: string;
  /** For <time>: the year, month or day it happened. */
  when: string;
  title: string;
  body: React.ReactNode;
  /** The April entry carries the Intel chart. */
  chart?: boolean;
}

const ENTRIES: Entry[] = [
  {
    date: "2021",
    when: "2021",
    title: "Paper money at 13",
    body: (
      <>
        I started trading with paper money when I was 13. It taught me how markets move, but
        losing fake money felt like nothing. That changed when the money was real.
      </>
    ),
  },
  {
    date: "January 2026",
    when: "2026-01",
    title: "Bought Intel",
    body: (
      <>
        I bought Intel at <Figure>$43.84</Figure>.
      </>
    ),
  },
  {
    date: "21 April 2026",
    when: "2026-04-21",
    title: "Sold Intel, two days early",
    body: (
      <>
        I sold at <Figure>$65.72</Figure>, up <Figure>50%</Figure>, and was happy with that. Two
        days later Intel reported earnings and had its best day since <Figure>1987</Figure>. I hadn&apos;t checked the date.
      </>
    ),
    chart: true,
  },
  {
    date: "Late April 2026",
    when: "2026-04",
    title: "Started building Canary",
    body: (
      <>
        Finance is the thing I get most excited about, and I wanted an immersive, interactive way
        for people to learn it, not another app that tells you what to buy. So I started building
        Canary with Claude Code: a watchlist, canary warnings and an AI briefing.
      </>
    ),
  },
  {
    date: "June–July 2026",
    when: "2026-06",
    title: "Essentials of Finance, Wharton",
    body: (
      <>
        My teacher Wayne taught me DCF and DDM valuation and the fundamentals of analysing a
        stock. He said most people don&apos;t do this work anymore, and that it can be what sets
        you apart. He also kept warning that AI can be wrong. That&apos;s why Canary has a research
        guide and its own DCF and DDM tools instead of buy and sell calls.
      </>
    ),
  },
  {
    date: "November 2026",
    when: "2026-11",
    title: "canarywatch.io went live",
    body: (
      <>
        The site went live with accounts, payments and a full accessibility pass, so it works with
        a keyboard, a screen reader and on any phone.
      </>
    ),
  },
  {
    date: "December 2026",
    when: "2026-12",
    title: "Redesigned around the canary",
    body: (
      <>
        I rebuilt the site around the idea behind the name: the canary in the coal mine, the early
        warning before things go wrong.
      </>
    ),
  },
];

// The newspaper columns: the date in the margin, a hairline, the entry.
// Baseline-aligned, so each date sits on its heading's first line.
const ROW = "grid gap-y-3 md:grid-cols-[11rem_minmax(0,1fr)] md:gap-x-0 md:items-baseline";
const DATE = "font-mono text-sm tabular-nums md:pr-8";
const BODY = "min-w-0 md:border-l md:border-border md:pl-10";

export default async function StoryPage() {
  const closes = await getIntelCloses();

  return (
    <Descent>
      <Navbar />

      <PageHero title="How Canary was built">
        <p>A build log. Diogo Sousa Martins, 18.</p>
        <AccountCount className="mt-3 block" />
      </PageHero>

      <section className="border-t border-border">
        <div className={`${CONTAINER} pb-20 sm:pb-28`}>
          <ol>
            {ENTRIES.map((entry) => (
              <li key={entry.title} className={`${ROW} border-b border-border`}>
                <p className={`${DATE} pt-10 text-text-secondary`}>
                  <time dateTime={entry.when}>{entry.date}</time>
                </p>
                <div className={`${BODY} pb-10 md:pt-10`}>
                  <h2 className="font-display font-normal text-3xl sm:text-4xl text-text-primary leading-tight">
                    {entry.title}
                  </h2>
                  <p className="mt-3 max-w-[56ch] font-body text-base sm:text-lg text-text-primary leading-relaxed">
                    {entry.body}
                  </p>
                  {entry.chart && closes && (
                    <div className="mt-8">
                      <IntelChart closes={closes} className="h-56 sm:h-80" />
                    </div>
                  )}
                </div>
              </li>
            ))}

            {/* What's next: open-ended, with room for the photo from the top. */}
            <li className={ROW}>
              <p className={`${DATE} pt-10 text-gold-ink`}>Next</p>
              <div className={`${BODY} pb-4 md:pt-10`}>
                <h2 className="font-display font-normal italic text-3xl sm:text-4xl text-text-primary leading-tight">
                  Climbing Kilimanjaro.
                </h2>
                <p className="mt-3 font-body text-base sm:text-lg text-text-primary leading-relaxed">
                  The canary&apos;s coming too.
                </p>
                <figure className="mt-8 max-w-md">
                  <div className="aspect-[4/3] border border-dashed border-border flex items-center justify-center">
                    <CanaryIcon status="yellow" size={40} pulse={false} />
                  </div>
                  <figcaption className="mt-2 font-mono text-[11px] text-text-secondary">
                    Photo from the top, when there is one.
                  </figcaption>
                </figure>
              </div>
            </li>
          </ol>
        </div>
      </section>

      <section className="border-t border-border">
        <div className={`${CONTAINER} ${SECTION_PAD} flex flex-col items-start gap-5`}>
          <p className="font-display text-3xl sm:text-4xl text-text-primary leading-tight">
            Built by Diogo Sousa Martins
          </p>
          <a
            href={LINKEDIN}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ kind: "text" })}
          >
            LinkedIn
            <span className="sr-only"> (opens in a new tab)</span>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path d="M4.5 2.5h5v5M9.5 2.5l-7 7" stroke="currentColor" strokeWidth="1.25" />
            </svg>
          </a>
        </div>
      </section>

      <SiteFooter />
    </Descent>
  );
}
