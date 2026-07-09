# SiteLog — Landing Page v2: Critique & Refinement Spec

Author: Maya (Design) · Companion to `landing-page.md` v1 (8 July 2026) · this is a refinement pass on the shipped page, not a redesign

---

## 0. How to use this document

Section 1 is the single highest-leverage fix and should be done first — it's cheap and touches everything downstream. Section 2 (P1) is the prioritized must-do list, in the order I'd tackle them. Section 3 (P2) is nice-to-do polish; ship without it if time-boxed. Section 4 is a verification checklist. All file paths are relative to the repo root (`apps/web/src/...`). Every class string given is a full replacement for the `className` on that element unless marked as an addition.

Direction is unchanged from v1: **Committed** colour strategy (one confident teal-ink brand hue, one clay accent reserved for the evidence motif), **light mode**, Fraunces/Public Sans pairing, restraint over flourish. Nothing below introduces a new colour token, a gradient, a card-within-a-card, or a new motion instance beyond what v1 already specified — this pass fixes execution gaps against the v1 spec and addresses layout problems that only show up at real viewport widths.

---

## 1. P1-0 — The type pairing isn't actually applied (fix this first)

**Finding.** `landing-page.md` §2 commits to Fraunces for every heading. In the shipped code, **every heading below the sticky header is rendering in Public Sans, not Fraunces.** The `font-display` utility class (wired correctly in `globals.css` and used correctly elsewhere — the header wordmark, and every app-shell page like onboarding/billing/team) was never added to any `h1`–`h4` on the landing page itself. Check `apps/web/src/components/landing/hero-section.tsx` line 19, or any section heading: the class list is `text-display-lg font-semibold text-text-primary` — size and weight, no `font-family`. Since `html` sets `font-sans` (Public Sans) as the page default and nothing overrides it for headings, the entire page's editorial-serif identity is currently absent except in the 25px "SiteLog" wordmark in the header.

This is very likely the root cause of the "reads slightly flat/monochrome" note: every single word on the page — hero headline, section heads, feature headings, FAQ questions — is currently the same sans body face at different sizes. The Fraunces/Public Sans contrast that's supposed to carry hierarchy ("the contrast between the two faces is doing hierarchy work; don't flatten it," v1 §2) has been flattened by omission. Fixing this alone will visibly change the character of the page before any layout work below.

**Fix — add `font-display` to these elements** (all other classes on each element stay as-is; this is additive):

| #   | File                        | Element                                                                   | Current classes (excerpt)                                                                        |
| --- | --------------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| 1   | `hero-section.tsx`          | `h1`                                                                      | `mt-4 max-w-2xl text-[56px] leading-[1.08] font-semibold text-text-primary md:text-display-hero` |
| 2   | `how-it-works-section.tsx`  | `h2`                                                                      | `text-display-lg font-semibold text-text-primary`                                                |
| 3   | `how-it-works-section.tsx`  | `h3` (inside `STEPS.map`)                                                 | `text-display-sm font-medium text-text-primary`                                                  |
| 4   | `feature-block-monthly.tsx` | `h3`                                                                      | `text-display-sm font-medium text-text-primary`                                                  |
| 5   | `trust-section.tsx`         | `h2`                                                                      | `text-display-lg font-semibold text-text-primary`                                                |
| 6   | `pricing-section.tsx`       | `h3` ("What's included")                                                  | `text-display-md font-medium text-text-primary`                                                  |
| 7   | `pricing-section.tsx`       | `p` (the "£39" price — same display scale as a heading, same fix applies) | `mt-4 text-display-lg font-semibold text-text-primary`                                           |
| 8   | `faq-section.tsx`           | `h2`                                                                      | `text-display-lg font-semibold text-text-primary`                                                |

For each: prepend `font-display` to the class string, e.g. row 2 becomes:

```
className="font-display text-display-lg font-semibold text-text-primary"
```

New headings introduced by P1-3 and P1-4 below (`feature-block-corrective.tsx`, `feature-block-list.tsx`) already include `font-display` in their spec — don't add it a second time.

**Deliberate exception — leave the FAQ `<summary>` in Public Sans.** See P1-6: FAQ questions are interactive controls, not editorial headings, and get a different fix.

No weight-loading changes needed: `layout.tsx` already loads Fraunces at weights 500 and 600, which covers every `font-semibold`/`font-medium` instance above.

---

## 2. P1 — must-do

### P1-1 — Hero: floating panel, dead space, no context (fixes observation 1)

**File:** `apps/web/src/components/landing/hero-section.tsx`

The two-column grid uses `lg:items-center`. Because the left copy block and the ledger panel are different heights, vertical centering leaves uneven empty space above and below whichever column is shorter — that's the "dead space above and below" and the "floats context-free" feeling. Two fixes:

**a. Top-align the columns instead of centering them:**

```diff
- <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-12 gap-y-10 px-6 lg:grid-cols-[58fr_42fr] lg:items-center">
+ <div className="mx-auto grid max-w-6xl grid-cols-1 gap-x-12 gap-y-10 px-6 lg:grid-cols-[58fr_42fr] lg:items-start">
```

**b. Trim the bottom padding slightly** — the hero should still be the most generous section on the page (that's intentional, v1 §5), but 96px bottom stacked against How It Works' own 96px top reads as one large 192px gap at desktop. Tighten the hero's bottom only, leave the top as-is:

```diff
- <section className="pt-16 pb-12 md:pt-32 md:pb-24">
+ <section className="pt-16 pb-12 md:pt-32 md:pb-20">
```

**c. Give the ledger panel a caption that ties it to the product.** Edit `apps/web/src/components/landing/audit-ledger-panel.tsx`: wrap the existing `aria-hidden` panel and add a visible caption below it, mirroring the exact pattern already used under the hash-chain diagram in `trust-section.tsx` (`mt-3 text-body-sm text-text-muted`):

```tsx
export function AuditLedgerPanel() {
  return (
    <div>
      <div aria-hidden="true" className="rounded-lg border border-border bg-surface p-6">
        <ul className="flex flex-col gap-4">{/* ...unchanged row markup... */}</ul>
      </div>
      <p className="mt-3 text-body-sm text-text-muted">
        Illustrative excerpt, not live customer data.
      </p>
    </div>
  );
}
```

Copy is deliberately **not** "a live register excerpt" — it's static example data (aria-hidden, invented rows), so calling it "live" would overclaim. "Illustrative excerpt, not live customer data" is honest and does the job: it tells the visitor what they're looking at without implying it's a real feed.

No animation on the caption — it's static text; the page's motion budget (v1 §8) stays at exactly two instances.

---

### P1-2 — Corrective-actions band: flat grey, no hierarchy (fixes observation 2)

**File:** `apps/web/src/components/landing/feature-block-corrective.tsx`

Currently a single centred paragraph on `bg-bg-subtle` — a neutral grey band with no heading, which is why it reads flat. Replace with a brand-tinted band (this is what "Committed" strategy is for: the brand hue should recur deliberately across the page, not just live in the header/buttons) and give it real typographic hierarchy: eyebrow → Fraunces heading → supporting line. Full replacement:

```tsx
/**
 * Features block B — brand-tinted, with a heading now (was a single flat
 * paragraph on neutral grey). Still the one deliberate centred statement
 * in this part of the page, per landing-page.md §6.4.
 */
export function FeatureBlockCorrective() {
  return (
    <div className="bg-brand-100 py-16">
      <div className="mx-auto max-w-[60ch] px-6 text-center">
        <p className="text-label font-semibold tracking-[0.06em] text-brand-700 uppercase">
          Corrective actions
        </p>
        <h3 className="font-display mt-3 text-display-sm font-medium text-text-primary">
          Not optional extras.
        </h3>
        <p className="mt-4 text-lead text-text-secondary">
          An out-of-range fridge reading raises an exception automatically, tells the person what to
          do — quarantine the stock, note the excursion, tell the manager — and stays open on the
          dashboard until someone resolves it with a note.
        </p>
      </div>
    </div>
  );
}
```

**Copy** (verbatim, all factually unchanged from v1 — just restructured into eyebrow/heading/body):

- Eyebrow: `Corrective actions`
- Heading: `Not optional extras.`
- Body: `An out-of-range fridge reading raises an exception automatically, tells the person what to do — quarantine the stock, note the excursion, tell the manager — and stays open on the dashboard until someone resolves it with a note.`

**Why `bg-brand-100` is safe here:** `text-text-primary`, `text-text-secondary`, and `text-brand-700` are all tinted to the same hue (195) as `brand-100` — this is exactly what the "tinted neutrals" system in `globals.css` is for, so this isn't gray-on-colour, it's same-hue darker tint on light brand fill, per the rule in v1 §3. Contrast is comfortably AA: `text-primary` (L23%) on `brand-100` (L93%) and `text-brand-700` (L31%) on `brand-100` both clear 4.5:1 by a wide margin.

**Heading-order note:** this adds an `h3` where there was previously no heading at all in this block. That's correct — it makes this block a proper sibling of the other two Features sub-blocks (`h3` in Block A, new `h3` in Block C below), instead of an unlabelled paragraph sitting between two headed sections.

---

### P1-3 — Feature list: narrow column, empty right half (fixes observation 3)

**File:** `apps/web/src/components/landing/feature-block-list.tsx`

The `dd` elements cap at `max-w-[65ch]` inside a full-width container with nothing constraining the `dl` itself — so the text wraps narrow and the desktop right half sits empty. Fix: a real two-column definition grid, plus a heading (currently this block has no heading of its own — it's the third Features sub-block and should be a sibling `h3` like the other two, not a headless list). Full replacement:

```tsx
type Entry = {
  term: string;
  description: string;
  badge?: string;
};

const ENTRIES: Entry[] = [
  {
    term: 'Kiosk mode for shared PCs.',
    badge: 'Coming soon',
    description:
      'Reception shares one computer between six people. Each check still requires a name and a 4-digit PIN, so every entry is attributable to a person, not a terminal.',
  },
  {
    term: 'Amendments, not edits.',
    description:
      'Nothing is ever edited or deleted. A correction is saved as a new entry that references the original, with a mandatory reason — both stay visible, always.',
  },
  {
    term: 'Template packs.',
    description:
      'Start from a GP surgery pack — vaccine fridge, Legionella, fire alarm, extinguishers, drills — and adjust every check before you switch it on.',
  },
  {
    term: 'A permission matrix you control.',
    description:
      'Owner, Manager, Staff, Auditor. The Owner decides exactly who can log, amend, export, or manage the team — and every change to that matrix is itself on the record.',
  },
];

/**
 * Features block C — a two-column definition grid (was a single narrow
 * column with an empty right half at desktop). Still no borders/containers
 * around each entry — not a card grid.
 */
export function FeatureBlockList() {
  return (
    <div>
      <h3 className="font-display text-display-sm font-medium text-text-primary">
        More on the record.
      </h3>
      <dl className="mt-8 grid grid-cols-1 gap-x-12 gap-y-10 md:grid-cols-2">
        {ENTRIES.map((entry) => (
          <div key={entry.term}>
            <dt className="flex flex-wrap items-baseline gap-x-2">
              <h4 className="font-display text-display-sm font-medium text-text-primary">
                {entry.term}
              </h4>
              {entry.badge ? (
                <span className="text-label font-semibold tracking-[0.06em] text-text-muted uppercase">
                  {entry.badge}
                </span>
              ) : null}
            </dt>
            <dd className="mt-2 max-w-[60ch] text-body text-text-secondary">{entry.description}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
```

**Copy changes (verbatim):**

- New block heading: `More on the record.` (echoes "on the record" from the hero lead — a deliberate callback, not a coincidence).
- Kiosk mode entry: add a small `Coming soon` label next to the term, and **remove** the trailing sentence "Coming shortly after launch." from the description. The status was previously buried at the end of a paragraph; it's now a scannable label instead, and removing the sentence avoids saying the same thing twice (label + sentence both saying "not available yet" is the redundancy the style guide flags). Trimmed description reads: `Reception shares one computer between six people. Each check still requires a name and a 4-digit PIN, so every entry is attributable to a person, not a terminal.`
- The other three entries (Amendments, Template packs, Permission matrix) are unchanged text, just re-flowed into the grid.

At `md:` and above this produces two rows of two columns (Kiosk / Amendments on row one, Template packs / Permission matrix on row two) — each column is roughly 500px wide inside `max-w-6xl`, which keeps body copy inside the 65–75ch measure. Below `md` it's a single column, same as before.

**Heading order:** `h2` (Features, sr-only) → `h3` (Block A "Built for the once-a-month user") → `h3` (Block B "Not optional extras." — P1-2) → `h3` (Block C "More on the record." — this fix) → `h4` × 4. No skipped levels.

---

### P1-4 — Trust section: hash-chain diagram wraps and the column is unbalanced (fixes observation 4)

**File:** `apps/web/src/components/landing/hash-chain-diagram.tsx`

**Root cause of the wrap:** the current diagram is a horizontal `flex flex-wrap` row of five items (`entry N-1 → hash → entry N → hash → entry N+1`). Adding up rendered box widths, padding, and gaps, the row needs roughly 520px to lay out on one line, but the panel it sits in (half of `max-w-6xl`, minus its own padding) only has about 480px available — so it wraps mid-chain, which is what you're seeing on the live page. It's also visually thin relative to the three-paragraph prose column beside it, which is the "sparse" and "empty right column" complaint.

**Fix:** rebuild it as a vertical, aligned chain — small dot markers connected by a vertical rule, one entry per row. This can't wrap (each row is just a line of text), it naturally fills more of the column's height (balancing it against the prose), and it reuses the exact same three ledger events shown in the hero panel instead of the abstract "entry N-1 / entry N" placeholders — so it reads as a designed artefact grounded in real content rather than a generic diagram, and ties back to the hero the same way the new hero caption ties forward to this section.

Full replacement:

```tsx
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

function ChainNode({ entry, isLast }: { entry: ChainEntry; isLast: boolean }) {
  return (
    <div className="flex gap-4">
      <div className="flex flex-col items-center">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full border-2 border-accent-600 bg-surface" />
        {!isLast ? <span className="w-px flex-1 bg-accent-600" /> : null}
      </div>
      <div className={isLast ? 'pb-0' : 'pb-6'}>
        <p className="text-body-sm text-text-primary">{entry.label}</p>
        <p className="text-body-sm text-accent-600 [font-variant-numeric:tabular-nums]">
          {entry.hash}
        </p>
      </div>
    </div>
  );
}

/**
 * Hash-chain diagram — vertical, aligned chain (was a horizontal row that
 * wrapped mid-chain at desktop widths). Reuses the same three events shown
 * in the hero ledger panel. Illustration of the prose beside it, so it stays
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
    </div>
  );
}
```

This is the P1-must-do version. P2-1 below layers an optional second "broken chain" example onto this same component — implement this version first regardless.

The dot-and-line node marker deliberately mirrors the "small coloured dot, not a filled pill/badge" status convention already specified for the app shell (v1 §9) — same visual language, reused here for the first time on the marketing page, which is a small consistency win, not a new pattern.

No change needed to `trust-section.tsx` itself — the grid, the `md:items-start` alignment, and the caption paragraph underneath are already correct; a taller diagram is what balances the column, not a layout change.

---

### P1-5 — FAQ: questions read too heavy (fixes observation 5)

**File:** `apps/web/src/components/landing/faq-section.tsx`

Current `<summary>` styling is `text-display-sm font-medium` — 25px, and (per P1-0) about to correctly become Fraunces. Even set correctly, 25px serif repeated seven times in a list is heavier than an FAQ needs, directly under a 44px `display-lg` `h2`. Rather than just shrinking the same face, reconsider what these actually are: `<summary>` elements are interactive disclosure controls, not editorial headings — closer kin to a button or nav link than to a section heading. Keep them in Public Sans (the UI face) at a smaller, semi-bold size, which both calms the visual weight and reinforces the correct semantic distinction (these aren't real headings, and now they don't look like the page's actual headings either).

```diff
- <summary className="cursor-pointer list-none text-display-sm font-medium text-text-primary marker:content-none">
+ <summary className="cursor-pointer list-none text-lead font-semibold text-text-primary marker:content-none">
```

This is a deliberate exception to P1-0, not an oversight — don't add `font-display` here.

Also tighten the rhythm slightly now that the question is smaller — reduce the per-item vertical padding and the gap before the answer:

```diff
- <details key={item.question} className="faq-item py-6">
+ <details key={item.question} className="faq-item py-5">
```

```diff
- <p className="mt-3 max-w-[65ch] text-body text-text-secondary">{item.answer}</p>
+ <p className="mt-2 max-w-[65ch] text-body text-text-secondary">{item.answer}</p>
```

No other changes to the FAQ section — `h2`, accordion semantics, and answer copy are unchanged.

---

## 3. P2 — nice-to-do

### P2-1 — Hash-chain diagram: show a broken link (extends P1-4)

The trust-section prose makes a specific claim: "if someone with database access tried to rewrite history, the chain would show exactly where it broke." The diagram currently only shows a healthy chain — it never shows what "broke" looks like, which is the actual point being made. Adding a second, small "if a record were altered" example directly visualises the claim instead of just illustrating a generic concept, and fills more of the right column (further addressing the "largely empty" note).

Extend `hash-chain-diagram.tsx` from the P1-4 version:

```tsx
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
```

`danger-600` is an existing status token (already used for the "must be between 2°C and 8°C" and "must be at least 50°C" states elsewhere on the page) — reused here for its correct purpose: this genuinely is an error/exception state, not decoration.

### P2-2 — One more band contrast: tint "How it works"

If P1-2's brand-tinted corrective band and P1-0's restored type pairing still leave the page feeling under-contrasted between hero and footer, add one more alternation. `HowItWorksSection` currently sits on the plain page background with no band of its own:

```diff
- <section id="how-it-works" className="py-24">
+ <section id="how-it-works" className="bg-bg-subtle py-24">
```

This produces a cleaner alternating rhythm down the page: Hero (`bg`) → How it works (`bg-subtle`) → Features A (`bg`) → Features B (`brand-100`) → Features C (`bg`) → Trust (`bg`) → No-patient-data strip (`brand-600`) → Pricing (`bg`) → FAQ (`bg`) → Footer (`bg-subtle`). Try P1 alone first — this may not be necessary once the type pairing is restored and the corrective band is tinted.

### P2-3 — Use the italic weight once

`layout.tsx` loads Fraunces italic, and v1 §2 explicitly reserves it "for emphasis words," but it's used nowhere on the page. One tasteful, low-risk use: italicise "never" in the hero headline.

**File:** `hero-section.tsx`

```diff
- <h1 className="font-display mt-4 max-w-2xl text-[56px] leading-[1.08] font-semibold text-text-primary md:text-display-hero">
-   The register that never lies.
- </h1>
+ <h1 className="font-display mt-4 max-w-2xl text-[56px] leading-[1.08] font-semibold text-text-primary md:text-display-hero">
+   The register that <em>never</em> lies.
+ </h1>
```

No class needed on the `em` — it inherits `font-display`/size/colour from the `h1` and browsers italicise `<em>` by default, which resolves to the loaded Fraunces italic 500/600 cut. Skip this if it reads as too cute in review; it's genuinely optional.

---

## 4. Verification checklist

Run through this after implementing P1 (and any P2 taken):

- [ ] Every landing-page `h1`–`h4` (and the pricing price) renders in Fraunces except the FAQ `<summary>`, which is deliberately Public Sans.
- [ ] Heading order top-to-bottom is exactly: `h1` (hero) → `h2` (How it works) → `h3` × 3 (steps) → `h2` (Features, sr-only) → `h3` (Monthly) → `h3` (Corrective) → `h3` (More on the record) → `h4` × 4 → `h2` (Trust) → `h2` (Pricing, sr-only) → `h3` (What's included) → `h2` (FAQ). No skipped level. Only one `h1` on the page.
- [ ] Contrast: `text-primary`/`text-secondary`/`text-brand-700` on the new `bg-brand-100` band all exceed 4.5:1 (same-hue tint on light brand fill, not gray-on-colour — verified against the L23%/L42%/L31% vs L93% deltas in `globals.css`). `danger-600` and `accent-600` text on `surface` (hash-chain diagram) reuse tokens already verified in `landing-page.md` §3.
- [ ] No new gradients, no gradient text, no side-stripe borders, no nested cards introduced by any change above.
- [ ] No new motion: the caption under the ledger panel, the corrective band, the feature grid, the vertical hash-chain, and the FAQ resize are all static. The only two animated moments on the page remain the ledger-row fade-in on load and the FAQ disclosure, both already gated on `prefers-reduced-motion`.
- [ ] Resize to 360px: hero collapses to one column (alignment change is `lg:` only, no effect below that breakpoint); feature list collapses to one column (`md:grid-cols-2` → default `grid-cols-1`); hash-chain diagram was already effectively vertical at mobile widths and is now vertical at all widths, so there's no separate mobile behaviour to check; FAQ questions wrap onto two lines without breaking layout.
- [ ] `pnpm lint` / `pnpm build` (or repo equivalent) clean — no unused `Entry.badge`/`broken` prop warnings, no TypeScript errors on the new component props.

---

## 5. What NOT to do (recap, unchanged from v1)

- Don't reintroduce Inter/Roboto or any of the banned faces — this pass keeps Fraunces + Public Sans, it just finally applies Fraunces where it was already specified.
- Don't add a third accent colour or a gradient to "fix" the flat feeling — the fix is applying the Committed strategy's brand tint more deliberately (P1-2) and restoring the type contrast (P1-0), not adding new colour.
- Don't wrap the new feature-grid entries or the chain nodes in bordered card containers — the grid and the vertical-line connector are doing the layout work; adding boxes around them would recreate the "narrow card grid" pattern this page has deliberately avoided everywhere else.
- Don't re-introduce "Coming shortly after launch" as a sentence once the badge is added (P1-3) — that's the exact redundant label+sentence pattern being removed.
- Don't change the fridge range (2–8°C), the Legionella hot-outlet minimum (50°C), the trial length, or the per-site price — none of that changed in this pass; every new/edited copy string above was checked against the current `feature-block-corrective.tsx` and `feature-block-list.tsx` source it replaces and carries no new factual claims.
