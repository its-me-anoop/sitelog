const NODES = ["entry N-1", "hash", "entry N", "hash", "entry N+1"];

/**
 * Hash-chain diagram — docs/design/landing-page.md §6.5.
 * Three linked boxes rendered as accent-600 line strokes on a surface panel,
 * not a glowing chain-link icon. Illustration of the prose beside it, so
 * it's `aria-hidden`.
 */
export function HashChainDiagram() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-stretch gap-0 rounded-lg border border-border bg-surface p-6"
    >
      <div className="flex flex-wrap items-center justify-center gap-3">
        {NODES.map((node, index) => {
          const isEntry = index % 2 === 0;
          return (
            <div key={`${node}-${index}`} className="flex items-center gap-3">
              {isEntry ? (
                <span className="rounded-md border border-accent-600 px-4 py-2 text-body-sm text-text-primary">
                  {node}
                </span>
              ) : (
                <span className="text-body-sm text-accent-600">{node}</span>
              )}
              {index < NODES.length - 1 ? (
                <span className="h-px w-6 bg-accent-600" />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
