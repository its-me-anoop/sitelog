import { HashChainDiagram } from "@/components/landing/hash-chain-diagram";

/**
 * Trust: the hash chain, explained honestly — docs/design/landing-page.md §6.5.
 * Given the most vertical weight on the page (112px) because it's the
 * credibility section, and it must not oversell.
 */
export function TrustSection() {
  return (
    <section className="py-28">
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-12 px-6 md:grid-cols-2 md:items-start">
        <div>
          <h2 className="text-display-lg font-semibold text-text-primary">
            Tamper-evident, not magic.
          </h2>

          <div className="mt-6 flex max-w-[62ch] flex-col gap-4 text-body text-text-secondary">
            <p>
              Every event that changes the record — a check logged, an
              amendment, a permission change — is written to an append-only
              log the moment it happens, with a server timestamp no one can
              set by hand. Each event stores a hash of itself plus the hash
              before it, so the events form a chain: alter or remove one, and
              every hash after it stops matching.
            </p>
            <p>
              That&apos;s what &lsquo;tamper-evident&rsquo; means here,
              precisely: if someone with database access tried to rewrite
              history, the chain would show exactly where it broke. It
              doesn&apos;t mean the record is on a public blockchain, and we
              won&apos;t tell you it is. It means that within SiteLog, the
              register can prove its own integrity — and that proof is
              embedded in every audit pack you export, alongside the
              sequence range it covers.
            </p>
            <p>
              The audit history screen has a &lsquo;Verify chain&rsquo;
              button. Use it before an inspection if you want the
              reassurance. Most managers never need to.
            </p>
          </div>
        </div>

        <div>
          <HashChainDiagram />
          <p className="mt-3 text-body-sm text-text-muted">
            SHA-256, chained per site, server-write only. Verified at export,
            not claimed as unbreakable.
          </p>
        </div>
      </div>
    </section>
  );
}
