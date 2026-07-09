type ChainEntry = {
  id: string;
  label: string;
  hash: string;
};

const CHAIN: ChainEntry[] = [
  { id: '0840', label: '#0840 — Fire alarm weekly — missed', hash: 'hash 0e4d…' },
  { id: '0841', label: '#0841 — Fridge check — completed', hash: 'hash 71c2…' },
  { id: '0842', label: '#0842 — Legionella outlet temps — completed', hash: 'hash a3f9…' },
];

const BROKEN_CHAIN: ChainEntry[] = [
  { id: '0841-broken', label: '#0841 — Fridge check — completed', hash: 'hash 71c2…' },
  { id: '0842-broken', label: '#0842 (rewritten after the fact)', hash: 'hash mismatch' },
];

function ChainNode({
  entry,
  isLast,
  broken,
}: {
  entry: ChainEntry;
  isLast: boolean;
  broken?: boolean;
}) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <span
          className={`h-2.5 w-2.5 shrink-0 rounded-full border-2 bg-surface ${broken ? 'border-danger-600' : 'border-accent-600'}`}
        />
        {!isLast ? (
          <span className={`w-px flex-1 ${broken ? 'bg-danger-600' : 'bg-accent-600'}`} />
        ) : null}
      </div>
      <div className={isLast ? 'pb-0' : 'pb-6'}>
        <p className="text-body-sm text-text-primary">{entry.label}</p>
        <p
          className={`text-body-sm [font-variant-numeric:tabular-nums] ${broken ? 'text-danger-600' : 'text-accent-600'}`}
        >
          {entry.hash}
        </p>
      </div>
    </div>
  );
}

/**
 * Hash-chain diagram — vertical, aligned chain (was a horizontal row that
 * wrapped mid-chain at desktop widths). Reuses the same three events shown
 * in the hero ledger panel, plus a small "if a record were altered" example
 * that visualises the specific tamper-evidence claim made in the prose
 * beside it (P2-1). Illustration of the prose beside it, so it stays
 * `aria-hidden`.
 */
export function HashChainDiagram() {
  return (
    <div aria-hidden="true" className="rounded-lg border border-border bg-surface p-6">
      <div className="flex flex-col">
        {CHAIN.map((entry, index) => (
          <ChainNode key={entry.id} entry={entry} isLast={index === CHAIN.length - 1} />
        ))}
      </div>
      <div className="mt-6 border-t border-border pt-6">
        <p className="text-label font-semibold tracking-[0.06em] text-danger-600 uppercase">
          If a record were altered
        </p>
        <div className="mt-4 flex flex-col">
          {BROKEN_CHAIN.map((entry, index) => (
            <ChainNode
              key={entry.id}
              entry={entry}
              isLast={index === BROKEN_CHAIN.length - 1}
              broken
            />
          ))}
        </div>
      </div>
    </div>
  );
}
