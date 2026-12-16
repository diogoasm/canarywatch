import CanaryIcon from "@/components/CanaryIcon";
import { resolveEarningsCanary } from "@/lib/canary";
import type { ReportTime, UpcomingEarning } from "@/lib/upcomingEarnings";

// "This week's earnings" on the homepage: a calendar strip, one column per
// trading day of the next seven, like the listings page of a newspaper.
// Phones get one row per day.

const WHEN: Record<ReportTime, string | null> = {
  bmo: "Before the open",
  amc: "After the close",
  dmh: "During the day",
  "": null,
};

const day = (iso: string, options: Intl.DateTimeFormatOptions) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { timeZone: "UTC", ...options });

function nextDays(count: number): string[] {
  const days: string[] = [];
  const d = new Date();
  for (let i = 0; i < count; i++) {
    days.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return days;
}

function Entry({ entry }: { entry: UpcomingEarning }) {
  const { status, reason } = resolveEarningsCanary(entry.date);
  const when = WHEN[entry.hour];
  return (
    <li className="flex items-start gap-2.5 py-3 first:pt-0">
      <span className="shrink-0 mt-0.5">
        <CanaryIcon status={status} size={20} pulse={false} />
        <span className="sr-only">{reason}</span>
      </span>
      <div className="min-w-0">
        <p className="font-mono text-sm font-bold text-text-primary">{entry.ticker}</p>
        <p className="font-body text-sm text-text-primary leading-snug">{entry.name}</p>
        {when && <p className="mt-0.5 font-body text-xs text-text-secondary">{when}</p>}
      </div>
    </li>
  );
}

export default function EarningsWeek({ entries }: { entries: UpcomingEarning[] }) {
  // Trading days, plus any weekend day that somehow has a report.
  const reporting = new Set(entries.map((e) => e.date));
  const days = nextDays(7).filter((d) => {
    const weekday = new Date(`${d}T00:00:00Z`).getUTCDay();
    return (weekday !== 0 && weekday !== 6) || reporting.has(d);
  });

  return (
    <section className="border-t border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28">
        <h2 className="font-mono text-xs font-normal uppercase tracking-widest text-text-secondary mb-3">
          This week&apos;s earnings
        </h2>
        <p className="font-body text-base text-text-primary">
          Well-known companies reporting in the next seven days.
        </p>

        {entries.length === 0 ? (
          <p className="mt-8 pt-6 border-t-2 border-text-primary font-body text-sm text-text-secondary">
            None of the big names report in the next seven days.
          </p>
        ) : (
          <ol
            className="mt-8 border-t-2 border-text-primary md:grid md:divide-x divide-border"
            style={{ gridTemplateColumns: `repeat(${days.length}, minmax(0, 1fr))` }}
          >
            {days.map((d) => {
              const today = entries.filter((e) => e.date === d);
              return (
                <li
                  key={d}
                  className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-x-4 py-4 border-b border-border md:block md:py-0 md:pb-6 md:border-b-0 md:px-4 md:first:pl-0 md:last:pr-0"
                >
                  <h3 className="font-body md:pt-4 md:pb-4 md:mb-3 md:border-b md:border-border">
                    <span className="block font-display text-lg md:text-xl font-bold text-text-primary leading-tight">
                      {day(d, { weekday: "short" })}
                    </span>
                    <span className="block font-mono text-xs text-text-secondary">
                      {day(d, { day: "numeric", month: "short" })}
                    </span>
                  </h3>
                  {today.length > 0 ? (
                    <ul className="divide-y divide-border">
                      {today.map((entry) => (
                        <Entry key={entry.ticker} entry={entry} />
                      ))}
                    </ul>
                  ) : (
                    <p className="font-body text-sm text-text-secondary">No big names</p>
                  )}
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
