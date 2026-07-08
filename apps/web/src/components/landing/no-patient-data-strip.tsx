/**
 * "No patient data, ever" trust strip — docs/design/landing-page.md §6.6.
 * Short, declarative, full-width band. No CTA — a standalone assurance, not
 * a conversion moment. Second and last deliberate use of centring on the page.
 */
export function NoPatientDataStrip() {
  return (
    <section
      aria-label="No patient data assurance"
      className="bg-brand-600 py-10"
    >
      <p className="mx-auto max-w-[68ch] px-6 text-center text-lead font-medium text-text-on-brand">
        SiteLog records facts about premises and equipment — fridge
        temperatures, alarm tests, extinguisher checks. It never asks for,
        stores, or processes patient data. That isn&apos;t a policy we could
        change later. It&apos;s not in the data model.
      </p>
    </section>
  );
}
