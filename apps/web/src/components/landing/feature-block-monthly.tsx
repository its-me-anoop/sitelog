function MonthlyEmailVisual() {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg border border-border bg-surface p-6"
    >
      <p className="text-body-sm text-text-muted">
        Your checks at Pembroke Surgery this month
      </p>
      <ul className="mt-4 flex flex-col gap-2 text-body text-text-primary">
        <li>Legionella outlet temperatures — due 8 Jul</li>
        <li>Fridge check, treatment room — due 12 Jul</li>
        <li>Fire alarm weekly test — due every Monday</li>
      </ul>
    </div>
  );
}

/**
 * Features block A — docs/design/landing-page.md §6.4.
 * Wide text/visual split, 60/40, visual on the left (reversed from the hero).
 */
export function FeatureBlockMonthly() {
  return (
    <div className="grid grid-cols-1 gap-12 md:grid-cols-[2fr_3fr] md:items-center">
      <MonthlyEmailVisual />
      <div>
        <h3 className="text-display-sm font-medium text-text-primary">
          Built for the once-a-month user.
        </h3>
        <p className="mt-3 max-w-[60ch] text-body text-text-secondary">
          Most checks are monthly. SiteLog is designed for people who
          won&apos;t remember where anything is three weeks from now. The
          monthly preview email lists what&apos;s due and links straight to
          the form, already signed in. There&apos;s nothing to relearn,
          because there&apos;s nothing to remember in the first place.
        </p>
      </div>
    </div>
  );
}
