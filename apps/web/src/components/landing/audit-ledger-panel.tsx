type LedgerRow = {
  sequence: string;
  timestamp: string;
  event: string;
  author: string;
  hash: string;
};

const LEDGER_ROWS: LedgerRow[] = [
  {
    sequence: '#0842',
    timestamp: '08 Jul 2026 09:14:02',
    event: 'Legionella outlet temps — completed',
    author: 'Tom W.',
    hash: 'a3f9…',
  },
  {
    sequence: '#0841',
    timestamp: '07 Jul 2026 18:02:11',
    event: 'Fridge check — completed',
    author: 'Priya K.',
    hash: '71c2…',
  },
  {
    sequence: '#0840',
    timestamp: '07 Jul 2026 09:00:00',
    event: 'Fire alarm weekly — missed (system)',
    author: '—',
    hash: '0e4d…',
  },
];

/**
 * Realistic audit-ledger excerpt — docs/design/landing-page.md §6.2.
 * This is an illustration of real data, not the information itself, so it is
 * marked `aria-hidden`; the hero's lead paragraph already carries the same
 * claim ("timestamped the moment it's saved, nothing can be backdated") as text.
 */
export function AuditLedgerPanel() {
  return (
    <div>
      <div aria-hidden="true" className="rounded-lg border border-border bg-surface p-6">
        <ul className="flex flex-col gap-4">
          {LEDGER_ROWS.map((row, index) => (
            <li
              key={row.sequence}
              className="animate-ledger-row flex flex-col gap-1 text-body-sm"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <div className="flex flex-wrap items-baseline gap-x-2">
                <span className="text-text-muted [font-variant-numeric:tabular-nums]">
                  {row.sequence}
                </span>
                <span className="text-text-muted [font-variant-numeric:tabular-nums]">
                  {row.timestamp}
                </span>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="text-text-primary">{row.event}</span>
                <span className="text-text-secondary">{row.author}</span>
              </div>
              <div className="text-brand-500 [font-variant-numeric:tabular-nums]">
                hash {row.hash}
              </div>
            </li>
          ))}
        </ul>
      </div>
      <p className="mt-3 text-body-sm text-text-muted">
        Illustrative excerpt, not live customer data.
      </p>
    </div>
  );
}
