/**
 * Features block B — docs/design/landing-page.md §6.4.
 * Full-bleed narrow strip, one deliberate centred statement.
 */
export function FeatureBlockCorrective() {
  return (
    <div className="bg-bg-subtle py-16">
      <p className="mx-auto max-w-[60ch] px-6 text-center text-lead text-text-primary">
        Corrective actions aren&apos;t optional extras. An out-of-range
        fridge reading raises an exception automatically, tells the person
        what to do — quarantine the stock, note the excursion, tell the
        manager — and stays open on the dashboard until someone resolves it
        with a note.
      </p>
    </div>
  );
}
