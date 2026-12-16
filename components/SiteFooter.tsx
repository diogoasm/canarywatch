import Link from "next/link";
import { CanaryLogoIcon } from "@/components/CanaryIcon";

/** credit: shown after "Built by Diogo Sousa Martins" (the homepage passes the account counter). */
export default function SiteFooter({ credit }: { credit?: React.ReactNode } = {}) {
  return (
    <footer className="border-t border-border">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          {/* Logo */}
          <div className="flex items-center gap-2">
            <CanaryLogoIcon size={22} />
            <span className="font-display text-xl text-text-primary">
              Canary
            </span>
          </div>

          {/* Links */}
          <div className="flex items-center gap-6">
            <Link
              href="/privacy"
              className="tap font-body text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              Privacy
            </Link>
            <Link
              href="/terms"
              className="tap font-body text-sm text-text-secondary hover:text-text-primary transition-colors"
            >
              Terms
            </Link>
          </div>

          {/* Tagline and credit */}
          <div className="text-center sm:text-right font-body text-text-secondary">
            <p className="text-sm italic">
              Built for retail traders. Not Wall Street.
            </p>
            <p className="mt-1 text-xs">
              <Link
                href="/story"
                className="tap underline underline-offset-4 decoration-text-secondary/40 hover:text-text-primary hover:decoration-current transition-colors"
              >
                Built by Diogo Sousa Martins
              </Link>
              {credit}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
