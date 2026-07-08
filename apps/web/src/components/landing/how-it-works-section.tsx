type Step = {
  number: string;
  heading: string;
  body: string;
  visual: React.ReactNode;
};

function FormSnippetVisual({ withWarning }: { withWarning?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="rounded-lg border border-border bg-surface p-6"
    >
      {withWarning ? (
        <p className="mb-4 rounded-md bg-warning-100 px-4 py-3 text-body-sm text-warning-700">
          Reading is out of range. A corrective note is required before this
          can be saved.
        </p>
      ) : null}
      <label className="block text-body-sm font-medium text-text-secondary">
        Fridge current temperature (°C)
      </label>
      <div className="mt-1.5 w-32 rounded-md border border-border-strong bg-bg px-4 py-3 text-body text-text-primary">
        9.4
      </div>
      <p className="mt-1.5 text-body-sm text-danger-600">
        Must be at least 50°C
      </p>
    </div>
  );
}

function ExportPackVisual() {
  return (
    <div
      aria-hidden="true"
      className="flex flex-col items-start gap-3 rounded-lg border border-border bg-surface p-6"
    >
      <span className="rounded-lg bg-brand-600 px-6 py-3 text-body-sm font-semibold text-text-on-brand">
        Export pack
      </span>
      <span className="text-body-sm text-text-muted">
        firesafety-pack-2025-2026.pdf
      </span>
    </div>
  );
}

const STEPS: Step[] = [
  {
    number: "01",
    heading: "Ten seconds to log.",
    body: "Tom gets a monthly email with exactly what's due at his site. He clicks through, already signed in, enters the two Legionella readings, and saves. Three interactions: open, enter, save.",
    visual: <FormSnippetVisual />,
  },
  {
    number: "02",
    heading: "Out of range, handled properly.",
    body: "If a reading fails, SiteLog won't let it disappear quietly. A corrective note is required before it can be saved, the button relabels itself ‘Save with exception,’ and every manager at the site is emailed immediately.",
    visual: <FormSnippetVisual withWarning />,
  },
  {
    number: "03",
    heading: "One click to prove it.",
    body: "When the inspector's in reception, generate a twelve-month pack for any category in under thirty seconds: every entry, every exception, every amendment, chain-verified, as a PDF.",
    visual: <ExportPackVisual />,
  },
];

/**
 * How it works — docs/design/landing-page.md §6.3.
 * A numbered sequence, not a 3-icon card grid: a plain brand-300 rule runs
 * down the left margin, and each step alternates which side its adjacent
 * visual sits on.
 */
export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-24">
      <div className="mx-auto max-w-6xl px-6">
        <h2 className="text-display-lg font-semibold text-text-primary">
          How it works
        </h2>

        <ol className="mt-12 border-l border-brand-300">
          {STEPS.map((step, index) => (
            <li
              key={step.number}
              className="grid grid-cols-1 gap-8 py-10 pl-8 first:pt-0 last:pb-0 md:grid-cols-2 md:items-center"
            >
              <div
                className={
                  index % 2 === 1 ? "md:order-2" : undefined
                }
              >
                <h3 className="text-display-sm font-medium text-text-primary">
                  {step.number} — {step.heading}
                </h3>
                <p className="mt-3 max-w-[60ch] text-body text-text-secondary">
                  {step.body}
                </p>
              </div>
              <div className={index % 2 === 1 ? "md:order-1" : undefined}>
                {step.visual}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
