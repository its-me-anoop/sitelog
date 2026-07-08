import { FeatureBlockCorrective } from "@/components/landing/feature-block-corrective";
import { FeatureBlockList } from "@/components/landing/feature-block-list";
import { FeatureBlockMonthly } from "@/components/landing/feature-block-monthly";

/**
 * Features — docs/design/landing-page.md §6.4.
 * Three distinct treatments in sequence, not a repeated icon+heading+text grid.
 */
export function FeaturesSection() {
  return (
    <section id="features" className="py-20">
      <h2 className="sr-only">Features</h2>

      <div className="mx-auto max-w-6xl px-6">
        <FeatureBlockMonthly />
      </div>

      <div className="my-20">
        <FeatureBlockCorrective />
      </div>

      <div className="mx-auto max-w-6xl px-6">
        <FeatureBlockList />
      </div>
    </section>
  );
}
