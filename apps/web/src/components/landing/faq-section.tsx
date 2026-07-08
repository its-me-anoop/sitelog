import { formattedPricePerSite } from "@/lib/pricing";

type FaqItem = {
  question: string;
  answer: string;
};

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Can a check be backdated or edited after it's saved?",
    answer:
      "No. Every timestamp is set by the server the moment an entry is saved — there's no field for the user to set a date, and there's no edit or delete function anywhere in the product, including for the account owner. If a value was wrong, you record an amendment: a new entry with the correction and a mandatory reason, saved alongside the original, which stays visible and marked superseded.",
  },
  {
    question: "What happens if a check is genuinely missed?",
    answer:
      "It's recorded as missed, permanently. Nothing converts a miss into a completion after the fact. A manager can attach an explanatory note (for example, “engineer on site, test deferred to 9 July”), but the note sits alongside the missed status — it doesn't change it.",
  },
  {
    question: "Does SiteLog ever store patient information?",
    answer:
      "No. The product records facts about premises and equipment — temperatures, test results, inspection dates. It's a hard design constraint: there's no field anywhere in the data model for a patient's name, condition, or record.",
  },
  {
    question: "Is the hash chain the same as a blockchain?",
    answer:
      "No, and we're specific about that on purpose. Each audit event stores a hash of the previous event plus itself, so the sequence is tamper-evident within SiteLog: if a record were altered, the chain would show exactly where it broke. It's verified at export and embedded in every audit pack. It isn't a distributed public ledger, and it doesn't need to be — the guarantee that matters is that your own database can prove it hasn't been quietly edited.",
  },
  {
    question: "How does pricing work across multiple sites?",
    answer:
      `${formattedPricePerSite} per active site per month (or an annual rate), billed through the Owner's billing page. A three-site organisation pays for three sites. There's no per-user charge — invite as many staff as you need.`,
  },
  {
    question: "What if six people share one computer at reception?",
    answer:
      "Kiosk mode locks the shared screen to a due-checks list; completing a check requires selecting your name and entering your personal 4-digit PIN, then it re-locks. Every entry is attributed to a person, never to “the front desk PC.” (Available as an early add-on; individual magic-link sign-in from the monthly email covers most sites from day one.)",
  },
  {
    question: "What does an inspector actually receive?",
    answer:
      "Either a PDF audit pack — cover page with the chain verification statement and sequence range, the schedule that was in force, every instance with its outcome including misses, every entry with its author and timestamp, and any amendments shown against their originals — or a time-limited, read-only guest link scoped to one site, which the inspector's own access to is itself recorded on the register.",
  },
];

/**
 * FAQ — docs/design/landing-page.md §6.8.
 * Native <details>/<summary> accordion: zero-JS keyboard accessibility,
 * no ARIA required.
 */
export function FaqSection() {
  return (
    <section id="faq" className="py-20">
      <div className="mx-auto max-w-[72ch] px-6">
        <h2 className="text-display-lg font-semibold text-text-primary">
          Frequently asked questions
        </h2>

        <div className="mt-8 flex flex-col divide-y divide-border">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} className="faq-item py-6">
              <summary className="cursor-pointer list-none text-display-sm font-medium text-text-primary marker:content-none">
                {item.question}
              </summary>
              <p className="mt-3 max-w-[65ch] text-body text-text-secondary">
                {item.answer}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
