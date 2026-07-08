# SiteLog — Milestone 1 Task Plan ("Register")

> Authored by Daniel (project-manager agent). Scope confirmed against PRD §10 (M1 · Register) and the milestone brief. Orchestrator decisions on the open questions are recorded at the end.

Explicitly excluded from this milestone: SCH beyond stub interfaces, LOG, AMD, CA, ALR, DSH, PCK, TPL — none of these are scheduled here, because instances/entries/scheduling logic land in M2.

## Assumptions

1. Firebase project does not exist yet and must be created by the user (europe-west2). Hosting: **Vercel for the app, Firebase for Auth/Firestore/Storage** (per brief; PRD Open Question 6 resolved in favour of Vercel).
2. GitHub repo `its-me-anoop/sitelog` does not exist yet.
3. Stripe is test-mode only in M1; no live webhook endpoint is deployed, so webhook handling is built and unit-tested but re-verified end-to-end at M3.
4. GP template pack (TPL-1) is **out of scope for M1** per the explicit milestone boundary — the brief supersedes PRD §10 here.
5. RBAC-6 (guest links) and RBAC-7 (kiosk/PIN) are out of scope; only RBAC-1/2/9 scaffolding is in.

---

## Phase 0 — Foundations

- **0.1 GitHub repo** `its-me-anoop/sitelog`, CI green on main. (S)
- **0.2 Firebase project** (europe-west2; Auth email/password + email-link enabled). Region is immutable — get it right first time. User-executed; code ships with placeholders + setup docs. (S)
- **0.3 pnpm monorepo scaffold**: `apps/web` (Next.js App Router, TS strict) + `packages/core` (pure TS). `pnpm install && pnpm build` succeed; Vitest passing in both. (M)
- **0.4 Tailwind + shadcn/ui + design tokens** — OKLCH tinted neutrals, non-default font pairing via `next/font`, type scale ≥ 1.25. A real design decision, not boilerplate. (S)
- **0.5 ESLint + Prettier** — import-boundary rule blocking `firebase*`/`next*`/`react*` inside `packages/core`; root `lint`/`typecheck` scripts. (S)
- **0.6 Playwright config only** — runs locally, not a CI gate in M1. (S)
- **0.7 GitHub Actions CI** — lint, typecheck, unit (Vitest), rules-emulator job. (M)
- **0.8 firebase.json / firestore.rules (fail-closed) / firestore.indexes.json / storage.rules**, europe-west2. (S)
- **0.9 Vercel config prepared, NOT connected** — document the hosting decision in ARCHITECTURE.md. (S)

## Phase 1 — Landing page (parallel; no backend dependency)

- **1.1 Landing page**: hero, value props, features, pricing (£39/site/month as a config value, not a hardcoded string), FAQ, footer. Responsive to 360px (NFR-1), WCAG 2.2 AA (NFR-3), no heading-level skips. (M)
- **1.2 Landing component tests** (Vitest + Testing Library): render per section, pricing figure + CTA asserted, accessible names. (S)

## Phase 2 — Auth & Organisation (ORG-1, ORG-2 name-only, RBAC-1/2/9)

- **2.1 Email+password signup with verification** — unverified users blocked from creating an org, checked server-side. (M)
- **2.2 Magic-link sign-in** — deep-link lands authenticated. Deliverability hardening is M3 (ALR-7); functional only in M1. (M)
- **2.3 Organisation creation (name only)** — server action creates org + Owner membership atomically. (S)
- **2.4 RBAC scaffolding** — four roles, permission keys seeded from the RBAC-4 default matrix on org creation, Owner always holds every key, single policy module (PRD §8 SOLID mapping). No matrix-editing UI (RBAC-3 is out). (M)
- **2.5 Server-side enforcement + tests (RBAC-9)** — one shared `hasPermission` policy consumed by server actions and mirrored in rules; missing permission ⇒ 403, never a silent no-op; full role × key test matrix. (M)

Critical path within the phase: 2.1 → 2.3 → 2.4 → 2.5; 2.2 parallel.

## Phase 3 — Site CRUD (ORG-2 site fields, ORG-4)

- **3.1 Site create/edit**: name, address, timezone (default Europe/London), working days, E&W bank holidays (static dataset for current + next year, editable), ad-hoc closures. Gated on the new `sites.manage` key (see decisions). (M)
- **3.2 Site list + retire (soft delete)** — retired sites keep data, hidden from default views; action audited as `site.retired` (M1 addition alongside `site.created`). (S)
- **3.3 Multi-site model (ORG-4)** — no singleton-site assumptions; list works with 0/1/N sites. (S)

## Phase 4 — Firestore security rules

- **4.1 Org-scoped tenancy rules** — membership + permission checked on every read/write; cross-org access impossible even with guessed IDs. (L)
- **4.2 Audit collection server-write-only** — client writes rejected regardless of role; reads gated by `history.view`. (M)
- **4.3 Rules emulator tests in CI** — `firebase emulators:exec`, pinned firebase-tools, covers tenancy isolation, matrix enforcement, audit write-protection. (M)

## Phase 5 — Audit scaffold (AUD-1/3/4)

- **5.1 Audit write path** — append-only, same Firestore transaction as the state change, per-site monotonic sequence via transaction-safe counter. (M)
- **5.2 SHA-256 hash chain in `@sitelog/core`** — `hash = SHA256(prevHash + canonicalJSON(event))`; deterministic canonical serialization (stable key order) — the single easiest place to introduce a silent bug. Resolve the serverTimestamp tension as a written design decision before coding. (M)
- **5.3 Event types wired**: `auth.login`, `user.invited`, `site.created`, `permission.changed` (fired on role assignment at invite), plus `site.retired`. Actor field supports `System` (AUD-7) even though nothing system-originated fires in M1. (M)
- **5.4 Chain verification + fast-check property tests** — tampering with any event breaks verification at exactly that sequence; clean chains always verify. (M)

## Phase 6 — Billing (BIL-1, BIL-2)

- **6.1 Stripe test-mode**: £39/site/month price, subscription per active site created `trialing` with 30-day trial, no card. (M)
- **6.2 Trial expiry ⇒ read-only** — enforced as a **read-time check** (trial end vs now at permission evaluation), not webhook-driven, since no deployed URL exists in M1. Webhook handler still built + unit-tested for status sync. Documented as a deliberate M1 decision, not a silent shortcut. (M)
- **6.3 Stripe customer portal, Owner-only (BIL-2)** — server-generated portal session; non-Owners get 403 from the server action, not just a hidden button. (S)

## Phase 7 — Tests, docs, DevOps close-out

- **7.1–7.4** Covered by 5.4, 2.5 (+ per-action denial/allow tests across Phases 3–6), 4.3, 1.2.
- **7.5 README / ARCHITECTURE.md / CONTRIBUTING.md** — setup, env vars, hosting decision, hash-chain design, TDD workflow.
- **7.6 Git history per feature** — one coherent commit per feature group, pushed as it lands.

---

## Critical path

0.2/0.3 → 2.1 → 2.3 → 2.4 → 2.5 → 3.1 → 4.1 → 4.2 → 4.3

The RBAC policy module (2.4/2.5) is the spine — every later phase reuses it. Hash-chain math (5.2/5.4) starts day one in `packages/core` in parallel. Landing page (1.x) fully parallel.

## Top 8 risks

1. **Stripe webhooks without a deployed URL** → trial expiry as read-time check in M1; webhook handler built + unit-tested, verified live in M3.
2. **Firebase project not created** → placeholders + `.env.example` + README setup steps; region europe-west2 called out as immutable.
3. **Hash chain vs `serverTimestamp()`** → resolved by design decision in ARCHITECTURE.md before implementation (trusted server clock in server actions / Admin SDK context); fast-check tests target that exact contract.
4. **Emulator flakiness in CI** → `emulators:exec` (atomic start/run/teardown), pinned firebase-tools, fast fixture-scoped suite.
5. **No `sites.manage` key in RBAC-2's launch set** → add a tenth key (decision below).
6. **`permission.changed` with no matrix editor in M1** → fired on role assignment at invitation (decision below).
7. **Design drift to shadcn-default/Inter** → tokens + font pairing locked (Maya's spec) before component work.
8. **Server-action vs rules logic drift** → permission matrix stored once in Firestore; both server actions and rules read the same data; paired tests in CI.

## Definition of done

- [ ] Repo exists, CI (lint, typecheck, unit, rules-emulator) green on main.
- [ ] Monorepo builds clean; `@sitelog/core` has zero framework imports (lint-enforced).
- [ ] Landing page: all sections, style-guide compliant, component tests pass, responsive to 360px, AA contrast.
- [ ] Signup with verification + magic-link work (against a user-supplied Firebase project).
- [ ] Org creation ⇒ Owner auto-assigned; site CRUD with all ORG-2 fields; retire is soft delete.
- [ ] Stripe: per-site trialing subscription, no card; trial expiry ⇒ read-only at permission-check time; Owner-only portal.
- [ ] RBAC: 4 roles, 10 keys, Owner irreducible, 403 on denial, identical enforcement in server actions and rules.
- [ ] Rules: org-scoped tenancy + audit server-write-only, emulator-tested in CI.
- [ ] Audit: append-only, per-site sequence, SHA-256 chain, same-transaction writes, events fire on real triggers.
- [ ] fast-check property tests: tamper-at-N detected at exactly N.
- [ ] README / ARCHITECTURE.md / CONTRIBUTING.md accurate to what was built.
- [ ] firebase.json / rules / indexes committed, europe-west2.
- [ ] Vercel config prepared, not connected.
- [ ] Feature-grouped git history, pushed incrementally.

---

## Orchestrator decisions on Daniel's open questions

1. **`sites.manage`**: added as a tenth permission key (Owner ✓, Manager ✓ by default). Documented as an M1 addition to RBAC-2's launch set.
2. **`permission.changed` trigger**: fired when a role is assigned/changed via invitation or membership management in M1; the full matrix editor (RBAC-3) lands next milestone.
3. **Hosting**: Vercel (user instruction). Firebase App Hosting decision recorded in ARCHITECTURE.md.
4. **TPL-1**: out of M1 — the milestone brief supersedes PRD §10's bundling.
5. **Stripe**: test-mode from zero; price created via documented setup steps; IDs via env vars.
