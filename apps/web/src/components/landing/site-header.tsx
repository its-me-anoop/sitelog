import Link from "next/link";

import { LOGIN_HREF, SIGNUP_HREF } from "@/lib/pricing";

const NAV_LINKS = [
  { label: "Product", href: "#features" },
  { label: "Pricing", href: "#pricing" },
  { label: "FAQ", href: "#faq" },
] as const;

/**
 * Sticky site header — docs/design/landing-page.md §6.1.
 * Left/right split, no centring; wordmark carries the brand, no logomark.
 * Below `sm` the section-jump links collapse (the same destinations are a
 * scroll away on a single-page layout); Log in and the trial CTA — the two
 * actions that aren't reachable by scrolling — stay visible at every width.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 min-h-[72px] border-b border-border-strong bg-surface">
      <div className="mx-auto flex min-h-[72px] max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="font-display text-display-sm font-semibold text-text-primary"
        >
          SiteLog
        </Link>

        <nav
          aria-label="Primary"
          className="flex flex-wrap items-center gap-x-6 gap-y-2"
        >
          <div className="hidden items-center gap-6 sm:flex">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-body text-text-secondary underline-offset-4 transition-colors hover:text-brand-500 hover:underline"
              >
                {link.label}
              </Link>
            ))}
          </div>
          <Link
            href={LOGIN_HREF}
            className="text-body text-text-secondary underline-offset-4 transition-colors hover:text-brand-500 hover:underline"
          >
            Log in
          </Link>
          <Link
            href={SIGNUP_HREF}
            className="rounded-lg bg-brand-600 px-4 py-2 text-body-sm font-semibold text-text-on-brand transition-colors hover:bg-brand-700 sm:px-6 sm:py-3 sm:text-body"
          >
            Start free trial
          </Link>
        </nav>
      </div>
    </header>
  );
}
