import Button from "@/components/Button";
import CanaryIcon from "@/components/CanaryIcon";
import type { CanaryStatus } from "@/types";

// The pieces every public page shares, so they keep one look: the grid, the
// type scale, the hero with its canary, the section label and the dark close.

/** The homepage grid: same width, same gutters, everything off the left edge. */
export const CONTAINER = "max-w-6xl mx-auto px-4 sm:px-6 lg:px-8";

/** Instrument Serif, one weight, set large. */
export const H1 =
  "font-display font-normal text-5xl sm:text-6xl lg:text-8xl text-text-primary leading-[0.95] tracking-tight";
export const H2 =
  "font-display font-normal text-4xl sm:text-5xl lg:text-6xl text-text-primary leading-[1.02] tracking-tight text-balance";

/** The vertical rhythm of a full section. */
export const SECTION_PAD = "py-20 sm:py-28";

/** The big hero bird: 120px on phones, 200px from a laptop up. */
export const HERO_BIRD = "w-[120px] h-[120px] lg:w-[200px] lg:h-[200px]";

/** The small uppercase label that names a section. */
export function SectionLabel({
  as: Tag = "p",
  className = "mb-8",
  children,
}: {
  as?: "p" | "h2";
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Tag className={`font-mono text-xs font-normal uppercase tracking-widest text-text-secondary ${className}`}>
      {children}
    </Tag>
  );
}

/** A page's opening: the headline and a line under it, the canary beside. */
export function PageHero({
  title,
  children,
  canary,
}: {
  title: React.ReactNode;
  children?: React.ReactNode;
  /** The bird's colour. Leave out for a hero without one. */
  canary?: CanaryStatus;
}) {
  return (
    <header className={`${CONTAINER} pt-20 pb-24 lg:pt-28 lg:pb-32`}>
      <div className="grid lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-12 lg:gap-16 items-center">
        <div className="min-w-0">
          <h1 className={`${H1} text-balance`}>{title}</h1>
          {children && (
            <div className="mt-6 max-w-[52ch] font-body text-base sm:text-lg text-text-secondary leading-relaxed">
              {children}
            </div>
          )}
        </div>
        {canary && (
          <div aria-hidden="true" className="lg:justify-self-center">
            <CanaryIcon status={canary} size={200} pulse={false} svgClassName={HERO_BIRD} />
          </div>
        )}
      </div>
    </header>
  );
}

/** The dark close at the bottom of a page, where the descent ends. */
export function ClosingSection({
  title,
  note = "Free. No card needed.",
}: {
  title: React.ReactNode;
  note?: string;
}) {
  return (
    <section className="on-dark bg-[#1A1A1A]">
      <div className={`${CONTAINER} ${SECTION_PAD} flex flex-col items-start gap-8`}>
        <h2 className={`${H2} !text-white`}>{title}</h2>
        <div className="flex flex-col items-start gap-4">
          <Button href="/signup">Start watching for free</Button>
          <p className="font-mono text-xs text-[#B0B0B0]">{note}</p>
        </div>
      </div>
    </section>
  );
}
