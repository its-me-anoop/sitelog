import Link from "next/link";

import {
  SIGNUP_HREF,
  TRIAL_DAYS,
  formattedPricePerSite,
  multiSiteExample,
} from "@/lib/pricing";

/**
 * Pricing — docs/design/landing-page.md §6.7.
 * A single pricing panel (not a 3-tier comparison grid, because there is one
 * plan) on the left third, explanatory content on the right two-thirds.
 */
export function PricingSection() {
  return (
    <section id="pricing" className="py-24">
      <h2 className="sr-only">Pricing</h2>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 md:grid-cols-3 md:items-start">
        <div className="rounded-lg border border-border bg-surface p-8">
          <p className="text-label font-semibold tracking-[0.06em] text-text-muted uppercase">
            Pricing
          </p>

          <p className="mt-4 text-display-lg font-semibold text-text-primary">
            {formattedPricePerSite}
            <span className="text-body font-normal text-text-muted">
              {" "}
              /site/month
            </span>
          </p>

          <p className="mt-2 text-body-sm text-text-secondary">
            {TRIAL_DAYS}-day free trial. No card required.
          </p>

          <Link
            href={SIGNUP_HREF}
            className="mt-6 inline-block rounded-lg bg-brand-600 px-6 py-3 text-body font-semibold text-text-on-brand transition-colors hover:bg-brand-700"
          >
            Start free trial
          </Link>

          <p className="mt-4 text-body-sm text-text-muted">
            Billed monthly or annually per active site. Cancel any time
            during the trial with nothing charged.
          </p>
        </div>

        <div className="md:col-span-2">
          <h3 className="text-display-md font-medium text-text-primary">
            What&apos;s included
          </h3>

          <div className="mt-4 flex max-w-[68ch] flex-col gap-4 text-body text-text-secondary">
            <p>
              Every plan includes the full register: unlimited checks and
              schedules, the full permission matrix, audit history with
              hash-chain verification, unlimited audit pack exports, monthly
              preview emails and weekly digests, and guest links for
              inspectors. There&apos;s no separate &lsquo;Pro&rsquo; tier
              holding back audit exports or history — the things an
              inspector might ask for are never behind a paywall.
            </p>
            <p>
              Multi-site organisations are billed per active site, so a
              {" "}
              {multiSiteExample.siteCount}-site group pays £
              {multiSiteExample.totalGBP}/month total, not a per-user fee. If
              a site&apos;s trial ends without a subscription, its data stays
              intact and visible, but logging pauses until it&apos;s
              subscribed — nothing is deleted for non-payment.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
