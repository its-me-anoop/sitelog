type Entry = {
  term: string;
  description: string;
  badge?: string;
};

const ENTRIES: Entry[] = [
  {
    term: 'Kiosk mode for shared PCs.',
    badge: 'Coming soon',
    description:
      'Reception shares one computer between six people. Each check still requires a name and a 4-digit PIN, so every entry is attributable to a person, not a terminal.',
  },
  {
    term: 'Amendments, not edits.',
    description:
      'Nothing is ever edited or deleted. A correction is saved as a new entry that references the original, with a mandatory reason — both stay visible, always.',
  },
  {
    term: 'Template packs.',
    description:
      'Start from a GP surgery pack — vaccine fridge, Legionella, fire alarm, extinguishers, drills — and adjust every check before you switch it on.',
  },
  {
    term: 'A permission matrix you control.',
    description:
      'Owner, Manager, Staff, Auditor. The Owner decides exactly who can log, amend, export, or manage the team — and every change to that matrix is itself on the record.',
  },
];

/**
 * Features block C — a two-column definition grid (was a single narrow
 * column with an empty right half at desktop). Still no borders/containers
 * around each entry — not a card grid.
 */
export function FeatureBlockList() {
  return (
    <div>
      <h3 className="font-display text-display-sm font-medium text-text-primary">
        More on the record.
      </h3>
      <dl className="mt-8 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {ENTRIES.map((entry) => (
          <div key={entry.term}>
            <dt className="flex flex-wrap items-baseline gap-x-2">
              <h4 className="font-display text-display-sm font-medium text-text-primary">
                {entry.term}
              </h4>
              {entry.badge ? (
                <span className="text-label font-semibold tracking-[0.06em] text-text-muted uppercase">
                  {entry.badge}
                </span>
              ) : null}
            </dt>
            <dd className="mt-2 max-w-[60ch] text-body text-text-secondary">{entry.description}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
