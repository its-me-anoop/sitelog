import Link from "next/link";

const FOOTER_LINKS = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Contact", href: "/contact" },
] as const;

/**
 * Footer — docs/design/landing-page.md §6.9.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-border-strong bg-bg-subtle py-16">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-6 md:flex-row md:items-center">
        <p className="text-body-sm text-text-muted">
          SiteLog, by Flutterly Ltd. Registered in England &amp; Wales.
          United Kingdom.
        </p>

        <nav aria-label="Legal" className="flex items-center gap-6">
          {FOOTER_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-body-sm text-text-secondary underline-offset-4 transition-colors hover:text-brand-500 hover:underline"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
