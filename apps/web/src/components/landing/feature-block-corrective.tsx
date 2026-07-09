/**
 * Features block B — brand-tinted, with a heading now (was a single flat
 * paragraph on neutral grey). Still the one deliberate centred statement
 * in this part of the page, per landing-page.md §6.4.
 */
export function FeatureBlockCorrective() {
  return (
    <div className="bg-brand-100 py-16">
      <div className="mx-auto max-w-[60ch] px-6 text-center">
        <p className="text-label font-semibold tracking-[0.06em] text-brand-700 uppercase">
          Corrective actions
        </p>
        <h3 className="font-display mt-3 text-display-sm font-medium text-text-primary">
          Not optional extras.
        </h3>
        <p className="mt-4 text-lead text-text-secondary">
          An out-of-range fridge reading raises an exception automatically, tells the person what to
          do — quarantine the stock, note the excursion, tell the manager — and stays open on the
          dashboard until someone resolves it with a note.
        </p>
      </div>
    </div>
  );
}
