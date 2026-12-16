import { getAccountCount } from "@/lib/accountCount";

/** "500+", then whole thousands rounded down: "1,000+", "2,000+". Null below 500. */
export function accountCountLabel(count: number | null): string | null {
  if (count === null || count < 500) return null;
  const floor = count >= 1000 ? Math.floor(count / 1000) * 1000 : 500;
  return `${floor.toLocaleString("en-US")}+ accounts`;
}

/** The live account counter. Renders nothing under 500 or when the count is unavailable. */
export default async function AccountCount({ className = "" }: { className?: string }) {
  const label = accountCountLabel(await getAccountCount());
  if (!label) return null;

  return (
    <span className={`font-mono text-xs tabular-nums text-text-secondary ${className}`}>{label}</span>
  );
}
