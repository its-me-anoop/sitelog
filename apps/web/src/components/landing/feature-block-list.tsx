type Entry = {
  term: string;
  description: string;
};

const ENTRIES: Entry[] = [
  {
    term: "Kiosk mode for shared PCs.",
    description:
      "Reception shares one computer between six people. Each check still requires a name and a 4-digit PIN, so every entry is attributable to a person, not a terminal.",
  },
  {
    term: "Amendments, not edits.",
    description:
      "Nothing is ever edited or deleted. A correction is saved as a new entry that references the original, with a mandatory reason — both stay visible, always.",
  },
  {
    term: "Template packs.",
    description:
      "Start from a GP surgery pack — vaccine fridge, Legionella, fire alarm, extinguishers, drills — and adjust every check before you switch it on.",
  },
  {
    term: "A permission matrix you control.",
    description:
      "Owner, Manager, Staff, Auditor. The Owner decides exactly who can log, amend, export, or manage the team — and every change to that matrix is itself on the record.",
  },
];

/**
 * Features block C — docs/design/landing-page.md §6.4.
 * A left-aligned definition list, not a card grid: no borders or containers
 * around each entry.
 */
export function FeatureBlockList() {
  return (
    <dl className="flex flex-col gap-8">
      {ENTRIES.map((entry) => (
        <div key={entry.term}>
          <dt>
            <h4 className="text-display-sm font-medium text-text-primary">
              {entry.term}
            </h4>
          </dt>
          <dd className="mt-2 max-w-[65ch] text-body text-text-secondary">
            {entry.description}
          </dd>
        </div>
      ))}
    </dl>
  );
}
