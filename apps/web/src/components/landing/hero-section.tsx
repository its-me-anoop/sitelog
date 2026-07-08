import Link from "next/link";

import { SIGNUP_HREF, TRIAL_DAYS } from "@/lib/pricing";
import { AuditLedgerPanel } from "@/components/landing/audit-ledger-panel";

/**
 * Hero — docs/design/landing-page.md §6.2.
 * Asymmetric two-column: 58% left-aligned copy, 42% ledger artefact.
 */
export function HeroSection() {
  return (
    <section className="pt-16 pb-12 md:pt-32 md:pb-24">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-12 gap-y-10 px-6 lg:grid-cols-[58fr_42fr] lg:items-center">
        <div>
          <p className="text-label font-semibold tracking-[0.06em] text-text-muted uppercase">
            Compliance register for healthcare sites
          </p>

          <h1 className="mt-4 max-w-2xl text-[56px] leading-[1.08] font-semibold text-text-primary md:text-display-hero">
            The register that never lies.
          </h1>

          <p className="mt-6 max-w-[60ch] text-lead text-text-secondary">
            SiteLog replaces the paper logbook. Every check is timestamped by
            the server the moment it&apos;s saved, nothing can be backdated,
            and a missed check stays a missed check — permanently, visibly,
            on the record.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              href={SIGNUP_HREF}
              className="rounded-lg bg-brand-600 px-6 py-3 text-body font-semibold text-text-on-brand transition-colors hover:bg-brand-700"
            >
              Start your {TRIAL_DAYS}-day free trial
            </Link>
            <Link
              href="#how-it-works"
              className="rounded-lg px-6 py-3 text-body font-semibold text-text-primary underline-offset-4 transition-colors hover:text-brand-500 hover:underline"
            >
              See how it works
            </Link>
          </div>

          <p className="mt-6 text-body-sm text-text-muted">
            No card required · No patient data, ever · Built and hosted in
            the UK
          </p>
        </div>

        <AuditLedgerPanel />
      </div>
    </section>
  );
}
