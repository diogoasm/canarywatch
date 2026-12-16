import type { EarningsStrip, ReportTime, UpcomingEarning } from "@/lib/upcomingEarnings";

// "This week's earnings" on the homepage: a calendar strip of the days on
// which well-known companies report, like the listings page of a newspaper.
// Only days with a report get a column; today's is marked. Phones get one
// row per day.

const WHEN: Record<ReportTime, string | null> = {
  bmo: "Before the open",
  amc: "After the close",
  dmh: "During the day",
  "": null,
};

const day = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

function Entry({ entry }: { entry: UpcomingEarning }) {
  const when = WHEN[entry.hour];
  return (
    <li className="py-3 first:pt-0">
      <p className="font-mono text-sm font-bold text-text-primary">{entry.ticker}</p>
      <p className="font-body text-sm text-text-primary leading-snug">{entry.name}</p>
      {when && <p className="mt-0.5 font-body text-xs text-text-secondary">{when}</p>}
    </li>
  );
}

export default function EarningsWeek({ strip }: { strip: EarningsStrip }) {
  const { entries, days: span } = strip;
  const today = new Date().toISOString().slice(0, 10);
  const days = Array.from(new Set(entries.map((e) => e.date))).sort();
  // Up to five columns fit from tablet width; more wait for a laptop.
  const wide = days.length > 5;
  const grid = wide ? "lg:grid lg:gap-x-6" : "md:grid md:gap-x-6";
  const column = wide
    ? "lg:block lg:py-0 lg:pb-6 lg:border-b-0"
    : "md:block md:py-0 md:pb-6 md:border-b-0";

  return (
    <section className="border-t border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <h2 className="font-mono text-xs font-normal uppercase tracking-widest text-text-secondary mb-3">
          {span === 7 ? "This week's earnings" : "Earnings in the next two weeks"}
        </h2>
        <p className="font-body text-base text-text-primary">
          Well-known companies reporting in the next {span === 7 ? "seven days" : "two weeks"}.
        </p>

        {entries.length === 0 ? (
          <p className="mt-8 pt-6 border-t-2 border-text-primary font-body text-sm text-text-secondary">
            None of the big names report in the next two weeks.
          </p>
        ) : (
          <ol className={`mt-8 ${grid}`} style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}>
            {days.map((d) => {
              const isToday = d === today;
              return (
                <li
                  key={d}
                  aria-current={isToday ? "date" : undefined}
                  className={`grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 py-4 border-t-2 ${
                    isToday ? "border-canary" : "border-text-primary"
                  } ${column}`}
                >
                  <h3 className={`font-body ${wide ? "lg:pt-4 lg:pb-4 lg:mb-3" : "md:pt-4 md:pb-4 md:mb-3"}`}>
                    {/* Every column keeps the label's line, so the day names
                        line up across the strip. */}
                    <span
                      className={`${isToday ? "block" : wide ? "hidden lg:block" : "hidden md:block"} min-h-[1.25rem] font-mono text-[11px] uppercase tracking-widest text-gold-ink`}
                    >
                      {isToday ? "Today" : ""}
                    </span>
                    <span className="block font-display text-lg md:text-xl font-bold text-text-primary leading-tight">
                      {day(d, { weekday: "short" })}
                    </span>
                    <span className="block font-mono text-xs text-text-secondary">
                      {day(d, { day: "numeric", month: "short" })}
                    </span>
                  </h3>
                  <ul className="divide-y divide-border">
                    {entries
                      .filter((e) => e.date === d)
                      .map((entry) => (
                        <Entry key={entry.ticker} entry={entry} />
                      ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        )}

        <p className="mt-4 font-mono text-[11px] text-text-secondary">
          Dates from Finnhub. Companies sometimes move them.
        </p>
      </div>
    </section>
  );
}
