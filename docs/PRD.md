# SiteLog · Product Requirements Document

|                         |                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| **Product**             | SiteLog (working title): web-based compliance register for small healthcare sites                                         |
| **Version**             | PRD v1.0                                                                                                                  |
| **Date**                | 8 July 2026                                                                                                               |
| **Author**              | Anoop Varghese, Flutterly Ltd                                                                                             |
| **Status**              | Draft for build                                                                                                           |
| **Companion documents** | Product & Compliance Document v0.1 (to be revised to v0.2 for the web pivot), interactive prototype `sitelog-web-app.jsx` |

---

## 1. Overview

SiteLog is a desktop-first web application that replaces the paper compliance logbooks kept by GP surgeries, dental practices, care homes and pharmacies. Sites record their recurring statutory checks (Legionella water temperatures, fire alarm and emergency lighting tests, fridge temperatures, extinguisher inspections, drills) against defined schedules, with structured inputs, photo evidence, enforced corrective actions for out-of-range results, and a tamper-evident, append-only audit history. When an inspector asks for evidence, a manager exports a complete audit pack in one action.

This PRD reflects the pivot from the original mobile-first concept to a **web application**. The reasoning: most checks are monthly or less frequent, the buyer and primary user sits at a desktop PC, and many small sites have no organisation-owned mobile devices. The product must therefore work excellently in a browser on an ordinary office computer, treat **email as the primary notification channel**, and solve **attribution on shared workstations** rather than assuming one device per person.

### 1.1 Product principles

1. **The register never lies.** Entries are append-only, timestamps are server-set, backdating is impossible, and gaps are shown as gaps. SiteLog's value to an inspector is that it cannot be quietly rewritten; every feature must protect that property.
2. **Ten seconds to log, one click to prove.** Routine logging must be near-frictionless; audit evidence must be a single export.
3. **No patient data, ever.** The product records facts about premises and equipment. This is a hard design constraint, not a policy.
4. **Built for the once-a-month user.** The product must re-engage users it has not seen for weeks: monthly preview emails, magic links straight to the due check, zero relearning cost.

---

## 2. Goals and non-goals

### 2.1 Goals (v1)

- A single site can run its full statutory checking calendar in SiteLog and stop using paper within one month.
- Every completed, late, missed or amended check is captured in an append-only, hash-chained audit history.
- Access is controlled by a granular, owner-editable permission matrix; every permission change is itself audited.
- A manager can generate an inspection-ready PDF audit pack for any category and date range in under 30 seconds.
- Pembroke Surgery completes a four-week parallel run against paper and elects to switch.

### 2.2 Non-goals (v1)

- Native iOS/Android apps and offline mode (the responsive web app must be usable in a phone browser, but is not optimised for it).
- Hardware sensor integration (Bluetooth probes, LoRa fridge monitors).
- Public API, SSO/SAML, custom role creation, multi-language UI.
- Any storage or processing of patient data, and any clinical decision support.

---

## 3. Users and personas

**Sandra, Practice Manager (role: Manager).** Owns compliance day to day. Configures schedules, chases missed checks, resolves exceptions, exports packs. Works at a desktop PC, lives in email, uses SiteLog weekly at most and heavily in the week before an inspection. Success for Sandra: nothing slips silently, and inspection prep goes from a weekend to a coffee break.

**Margaret, Registered Manager / Partner (role: Owner).** Legally accountable to the CQC. Wants assurance, not admin: a dashboard she can glance at monthly, and control over exactly who can change what. Sets the permission matrix and billing.

**Tom, Caretaker (role: Staff).** Performs most physical checks: fire alarm weekly, emergency lighting and Legionella temperatures monthly, extinguishers monthly. May share a workstation with reception. Needs a due list that tells him exactly what to do and inputs he cannot get wrong.

**Priya, Healthcare Assistant (role: Staff).** Does the daily fridge check and infection-control sign-offs. Reads the fridge display, walks to the nearest PC, logs in seconds.

**CQC Inspector (role: Auditor).** Reviews evidence during an inspection via a time-limited, read-only guest link, or receives an exported pack. Must be able to trust that the record could not have been rewritten.

---

## 4. Success metrics

| Metric                                                            | Target (first 6 months post-launch)            |
| ----------------------------------------------------------------- | ---------------------------------------------- |
| Activation: site completes setup and logs 5 checks within 14 days | 70% of new sites                               |
| Median time to log a routine check (page open to saved)           | Under 15 seconds                               |
| Customer adherence rate (checks completed on time) after 60 days  | 90%+ median per site                           |
| Trial to paid conversion                                          | 40%                                            |
| Monthly logo churn after month 3                                  | Under 2%                                       |
| Audit packs exported per active site per quarter                  | At least 1                                     |
| Pilot outcome                                                     | Pembroke switches off paper after parallel run |

Instrument all of the above from day one (privacy-respecting, aggregate product analytics only).

---

## 5. Functional requirements

Priorities: **P0** must ship in the MVP; **P1** fast follow within three months of launch; **P2** later.

### 5.1 Organisations, sites and onboarding (ORG)

- **ORG-1 (P0).** Sign-up with email and password, with email verification. Passwordless magic-link sign-in supported from launch (it also powers notification deep links).
- **ORG-2 (P0).** A user creates an Organisation and one or more Sites. A site has: name, address, timezone (default Europe/London), working days, bank holiday calendar (England & Wales default, editable), and ad-hoc closure dates.
- **ORG-3 (P0).** On site creation the user selects a template pack (see TPL) or starts empty, then reviews every generated check before activation.
- **ORG-4 (P0).** Multiple sites per organisation are supported in the data model and UI; billing is per active site.
- **ORG-5 (P1).** Site closure dates cause scheduled instances on those dates to be recorded as "waived: site closed" rather than missed, with the waiver visible in history and packs.

### 5.2 Identity, roles and permissions (RBAC)

- **RBAC-1 (P0).** Four roles: Owner, Manager, Staff, Auditor. Every user holds exactly one role per organisation.
- **RBAC-2 (P0).** Permissions are granular keys, not hardcoded role checks. Launch set: `dashboard.view`, `checks.log`, `checks.amend`, `schedules.manage`, `history.view`, `packs.export`, `team.view`, `team.manage`, `permissions.manage`. All authorisation decisions in UI, server actions and Firestore security rules evaluate permission keys, so new keys can be added without refactoring.
- **RBAC-3 (P0).** The Owner can edit the role-to-permission matrix for Manager, Staff and Auditor. The Owner role always holds every permission and cannot be reduced (prevents lockout). Every toggle writes a `permission.changed` audit event.
- **RBAC-4 (P0).** Default matrix:

| Permission         | Owner | Manager | Staff | Auditor |
| ------------------ | ----- | ------- | ----- | ------- |
| View dashboard     | ✓     | ✓       | ✓     | ✓       |
| Log checks         | ✓     | ✓       | ✓     |         |
| Amend entries      | ✓     | ✓       |       |         |
| Edit schedules     | ✓     | ✓       |       |         |
| View audit history | ✓     | ✓       |       | ✓       |
| Export audit packs | ✓     | ✓       |       |         |
| View team          | ✓     | ✓       |       |         |
| Manage team        | ✓     | ✓       |       |         |
| Change permissions | ✓     |         |       |         |

- **RBAC-5 (P0).** Invitations by email with role selection; invites expire after 14 days; acceptance and role changes are audited.
- **RBAC-6 (P0).** Auditor access is granted via a **guest link**: read-only, scoped to one site, default expiry 14 days (max 90), revocable at any time. Creation, each access session, and revocation are audited. Guest links require the visitor to enter their name and organisation, which is stamped on their audit events.
- **RBAC-7 (P1). Shared workstation mode.** A site device can be placed in kiosk session: the due list is visible, but completing a check requires the staff member to select their name and enter their personal 4-digit PIN, re-locking after each entry. Rationale: attribution on the one reception PC six people share is the reality of small sites and is essential to audit integrity. PINs are set per user, rate-limited, and PIN entry failures are audited.
- **RBAC-8 (P1).** Optional TOTP MFA for any user; organisation policy can enforce MFA for Owner and Manager roles.
- **RBAC-9 (P0).** Enforcement is server-side. The UI hiding a control is a courtesy; Firestore rules and server actions are the boundary. A request without the required permission returns 403 and is never silently downgraded.

### 5.3 Checks and schedules (SCH)

- **SCH-1 (P0).** A Check defines: name, category (Fire safety, Water safety, Cold chain, Health & safety, Infection control, Electrical, Custom), site, assignee (role or named users), input type, guidance notes, acceptance criteria text, and photo policy (off / optional / required).
- **SCH-2 (P0).** Input types at launch: **readings** (one or more named numeric fields, each with a validation rule of minimum, maximum, or range, and a unit) and **pass/fail** (with optional note). **Checklist** (list of items each ticked) is P1. Free text only as an optional note field, never the primary result.
- **SCH-3 (P0).** Schedules are RRULE-based recurrences: daily on working days, weekly on chosen weekdays, monthly by date or by position (e.g. first Monday), quarterly, annual. Each schedule has a due time and a grace window (default: end of the due day).
- **SCH-4 (P0).** A server-side scheduler materialises due **instances** ahead of time. Instance states: `upcoming → due → overdue → (completed | completed_with_exception | missed | waived)`. Missed instances are permanent records; nothing ever converts a miss into a completion.
- **SCH-5 (P0).** Schedule changes are versioned with an effective-from date. Historical instances retain the schedule version that generated them; audit packs show which schedule was in force during the period and any changes made within it. Every change writes a `schedule.changed` audit event.
- **SCH-6 (P0).** Recurrence logic lives in the pure domain core (see section 8) and must be timezone and DST safe. Acceptance: the same rule set produces identical instance sequences across DST transitions, leap years, and month-end boundaries (property-based tests required).
- **SCH-7 (P1).** A missed instance can have a Manager **note** attached (e.g. "engineer on site, test deferred to 9 Jul"). The note never changes the missed status; it appears alongside it in history and packs.

### 5.4 Logging (LOG)

- **LOG-1 (P0).** The Checks page lists instances for the selected site ordered overdue, due, upcoming, completed, filterable by category and searchable by name.
- **LOG-2 (P0).** Logging a check takes at most three interactions from the due list: open, enter result, save. Numeric fields validate live against their rules; invalid input is flagged inline with the rule stated in plain language ("must be at least 50°C").
- **LOG-3 (P0).** Timestamps are set by the server, never the client. There is no mechanism to backdate an entry. A check logged after its grace window saves normally but the instance is marked `late`, visibly and permanently.
- **LOG-4 (P0).** An out-of-range reading or a fail result cannot be saved without a corrective action note (see CA). The save button label changes to "Save with exception" so the user knowingly records one.
- **LOG-5 (P0).** Photo evidence: browser file upload (JPEG/PNG/HEIC, HEIC converted server-side; 10 MB limit), stored in Cloud Storage under the entry, shown as thumbnails on the entry and embedded in packs. Where a check's photo policy is "required", save is blocked without one.
- **LOG-6 (P0).** Entries are immutable once saved. There is no edit and no delete anywhere in the product, including for the Owner. Corrections happen only through amendment (AMD).
- **LOG-7 (P1).** Bulk logging for checklist-style rounds (e.g. sign off all five extinguishers in one flow), each item still recorded as its own attributable result.

### 5.5 Amendments (AMD)

- **AMD-1 (P0).** A user with `checks.amend` can amend an entry. The amendment captures corrected values, a mandatory reason, the amender's identity and a server timestamp, and is saved as a **new entry referencing the original**. The original is marked superseded and remains fully visible.
- **AMD-2 (P0).** If corrected values are out of range, the corrective action requirement applies exactly as in LOG-4.
- **AMD-3 (P0).** Everywhere an amended entry appears (task history, audit history, packs), the chain original → amendment is explicit. An `entry.amended` audit event is written.

### 5.6 Audit history (AUD)

- **AUD-1 (P0).** Every state-changing action writes an event to an **append-only audit log** with: per-site monotonic sequence number, server timestamp, actor (user, guest visitor, or system), event type, human-readable description, structured payload, and hash.
- **AUD-2 (P0).** Event types at launch: `check.completed`, `exception.raised`, `corrective.recorded`, `corrective.resolved`, `entry.amended`, `instance.missed`, `instance.waived`, `schedule.created`, `schedule.changed`, `permission.changed`, `user.invited`, `user.role_changed`, `guest_link.created`, `guest_link.accessed`, `guest_link.revoked`, `pack.exported`, `auth.login`, `auth.login_failed`, `note.added`.
- **AUD-3 (P0).** **Hash chain:** each event stores SHA-256(previous event hash + canonical JSON of this event). A verification function recomputes the chain for a site and reports intact or broken-at-sequence-N. The audit history UI exposes a "Verify chain" action; every exported pack embeds the verification result and the sequence range it covers.
- **AUD-4 (P0).** Clients can never write to the audit collection. Audit events are emitted only by server-side code, in the same transaction as the state change they describe (an entry save that fails to write its audit event rolls back entirely).
- **AUD-5 (P0).** Audit history UI: reverse-chronological ledger with sequence numbers and hash prefixes, filter by event type and actor, free-text search, permission-gated by `history.view`.
- **AUD-6 (P1).** CSV export of the filtered audit history.
- **AUD-7 (P0).** System-originated events (scheduler marking an instance missed) are attributed to "System" and are subject to the same chain.

### 5.7 Exceptions and corrective actions (CA)

- **CA-1 (P0).** Any fail or out-of-range result automatically raises an exception with an open **corrective action** containing the user's note from LOG-4.
- **CA-2 (P0).** Cold-chain exceptions additionally display fixed guidance at the moment of logging: do not use the stock, quarantine it, record the excursion duration, inform the manager. (Guidance is informational; SiteLog gives no clinical advice.)
- **CA-3 (P0).** Corrective actions have states open → resolved. Resolution requires a note and is audited. Open actions appear on the dashboard until resolved.
- **CA-4 (P0).** Exceptions trigger an immediate email to all users holding the Manager role at that site (see ALR-2).

### 5.8 Alerts and notifications (ALR)

Email is the primary channel. Every notification email deep-links via magic link directly to the relevant screen with the user already authenticated (subject to session policy).

- **ALR-1 (P0). Monthly preview.** On the first working day of each month, each user with due checks that month receives "Your checks at [site] this month": the list, dates, and one-click links. For a product used monthly, this email is the product's heartbeat.
- **ALR-2 (P0). Exception alert.** Immediate email to site Managers on any exception, containing the check, values, who logged it, and the corrective note.
- **ALR-3 (P0). Missed check escalation.** At grace expiry, email the assignee. If still incomplete after a per-check escalation delay (default 24 hours; cold chain default 2 hours), email Managers. Each notification is recorded (P1: shown on the instance).
- **ALR-4 (P0). Weekly digest.** Monday morning email to Managers and Owner: adherence last 7 days, missed items, open corrective actions, what's due this week.
- **ALR-5 (P0).** Per-user notification preferences (digest on/off, reminder timing) except exception alerts to Managers, which cannot be disabled while holding the role.
- **ALR-6 (P2).** SMS for cold-chain exceptions.
- **ALR-7 (P0).** Deliverability: dedicated transactional provider, SPF/DKIM/DMARC configured, bounce and complaint handling before launch. If reminder emails land in spam, the product fails; treat deliverability as a launch-blocking requirement.

### 5.9 Dashboard (DSH)

- **DSH-1 (P0).** Per-site dashboard: adherence % over trailing 90 days, monthly adherence trend, adherence by category, counts of overdue and due-this-week, open corrective actions, and a "needs attention" list.
- **DSH-2 (P0).** Adherence definition: instances completed on time ÷ instances scheduled, excluding waived. Late completions count against on-time adherence but are distinguished from misses. The definition is documented in-product (inspectors will ask).
- **DSH-3 (P1).** Organisation roll-up view across sites.

### 5.10 Audit packs (PCK)

- **PCK-1 (P0).** A user with `packs.export` generates a PDF pack for chosen categories and a date range. Contents: cover page (site, period, generated-at server timestamp, generated-by, chain verification statement with sequence range); adherence summary; the schedule in force including any changes during the period; every instance in the period with outcome (including missed and waived); every entry with values, author, timestamp, photo thumbnails; exceptions with corrective actions and resolutions; amendments shown alongside their originals.
- **PCK-2 (P0).** Packs are generated server-side, stored in Cloud Storage, downloadable via short-lived signed URL, and every generation writes a `pack.exported` audit event. Target: a 12-month single-category pack in under 30 seconds.
- **PCK-3 (P1).** Share a pack with an external email address via expiring link (access audited).

### 5.11 Template packs (TPL)

- **TPL-1 (P0).** GP surgery pack: vaccine fridge min/max/current (daily, range 2 to 8°C, photo required), fire alarm call point test (weekly, rotating point noted in guidance), emergency lighting function test (monthly), Legionella sentinel outlet temperatures (monthly; hot minimum 50°C, cold maximum 20°C), fire extinguisher visual inspection (monthly), first aid kit check (monthly), cleaning sign-off (weekly), fire drill (quarterly), PAT review (annual), water risk assessment review (annual).
- **TPL-2 (P0).** Templates are starting points: every generated check is editable or deletable before and after activation (deletion of a check retires it; its history remains).
- **TPL-3 (P1).** Dental pack (adds HTM 01-05 steriliser daily/weekly tests) and care home pack (adds food safety temperatures, hoist and bed-rail checks, drill variants).
- **TPL-4 (P2).** Pharmacy pack.

### 5.12 Billing (BIL)

- **BIL-1 (P0).** Stripe subscription per active site, monthly and annual prices, 30-day trial without card. Trial expiry moves the site to read-only (data intact, logging disabled) until subscribed.
- **BIL-2 (P0).** Owner-only billing page via Stripe customer portal.
- **BIL-3 (P1).** Multi-site pricing tiers.

---

## 6. Non-functional requirements (NFR)

- **NFR-1 Browsers and hardware (P0).** Current Chrome, Edge, Firefox, Safari; Windows 10 era office PCs are the baseline hardware. Fully responsive down to 360 px so a phone browser works when someone happens to have one.
- **NFR-2 Performance (P0).** First meaningful paint under 3 s on baseline hardware; perceived save round-trip under 1 s (optimistic UI with server confirmation); due list interactive with 500+ instances.
- **NFR-3 Accessibility (P0).** WCAG 2.2 AA: full keyboard operability, visible focus, labels and error text tied to inputs, contrast-checked palette, reduced-motion respected.
- **NFR-4 Availability and recovery (P0).** 99.9% target; Firestore point-in-time recovery enabled; daily backups; restore procedure tested before launch (RPO ≤ 24 h, RTO ≤ 4 h).
- **NFR-5 Security (P0).** All traffic TLS; encryption at rest (Google-managed); org-scoped multi-tenancy enforced in security rules with emulator rule tests in CI; sessions expire after 12 h idle (configurable per org); audit collection writable by server only; secrets in Secret Manager; dependency scanning in CI.
- **NFR-6 Data protection (P0).** As per the Product & Compliance Document: Firestore and Storage in europe-west2; customer is controller, Flutterly is processor under an Article 28 DPA; no patient data by design and by terms; erasure implemented as account deletion plus pseudonymisation of historical entries for the retention period; configurable per-category retention with defaults (Legionella records 5 years); 90-day export window after subscription end.
- **NFR-7 Auditability of the platform itself (P1).** Administrative access by Flutterly staff to customer data is itself logged and disclosed in the DPA.
- **NFR-8 Observability (P0).** Error tracking, structured logs on all Functions, alerting on scheduler failures (a silently dead scheduler is the worst possible failure: checks stop being generated and nobody is told). Scheduler health check is externally monitored.

---

## 7. Key user flows

**F1 Onboarding.** Sign up → verify email → create organisation → create site (working days, holidays) → choose GP pack → review and adjust checks → invite team → dashboard shows first due items. Target: under 20 minutes to first logged check.

**F2 Routine monthly check (the heartbeat).** Tom receives the monthly preview email → clicks "Legionella outlet temperatures" magic link → lands on the logging form → enters hot 51.2, cold 17.4 → attaches photo → Save → confirmation, audit event, instance completed. Under 60 seconds including reading the taps.

**F3 Out-of-range.** Priya enters fridge current 9.4°C → inline range warning → completes reading → corrective note required ("stock quarantined, manager informed") → Save with exception → Managers emailed instantly → corrective action open on dashboard → Sandra resolves it after the engineer visit, with a note; resolution audited.

**F4 Amendment.** Sandra spots a transposed reading → opens the entry → Amend → corrected values plus mandatory reason → original marked superseded, amendment recorded against Sandra → both visible in history and packs.

**F5 Missed check.** Grace window passes → scheduler marks instance missed (system audit event) → assignee emailed → escalation to Managers after the configured delay → the miss remains permanently visible; Sandra optionally attaches a note (P1).

**F6 Inspection.** Inspector arrives → Sandra generates a Fire safety pack for the last 12 months (chain verified, sequence range stamped) → hands over the PDF, or issues a 14-day read-only guest link scoped to the site; the inspector's access is itself audited.

---

## 8. Technical architecture and constraints

**Stack.** Next.js (App Router, TypeScript) for the web app; Firebase Auth (password + magic link), Firestore (europe-west2), Cloud Storage, Cloud Functions (scheduled instance generation, escalation timers, email fan-out, PDF generation), Stripe for billing, a transactional email provider. Hosting on Firebase App Hosting or Vercel (decide in M1; App Hosting keeps everything in one console and region story).

**Domain core.** A pure TypeScript package, `@sitelog/core`, with zero Firebase or framework imports: recurrence engine, instance state machine, reading validation, adherence calculation, and hash-chain construction/verification. Built strictly test-first; recurrence gets property-based tests (fast-check) across DST, leap years and month boundaries. This package is the system's contract: the same code runs in server actions, Functions and (for instant validation) the browser.

**Write path.** All mutations go through server actions / callable Functions that (a) check the permission key, (b) apply the change and (c) append the audit event in one Firestore transaction with server timestamps. Clients never write entries, instances or audit events directly; security rules enforce this, and rules are covered by emulator tests in CI.

**SOLID mapping.** Domain entities and use cases carry single responsibilities; storage sits behind repository interfaces (keeping a future move off Firestore honest); notification channels implement one dispatch interface so SMS later is an addition, not a rewrite; permission evaluation is a single policy module consumed everywhere.

**Testing strategy.** TDD on `@sitelog/core` (target: near-total coverage, it is the product); emulator tests for security rules and transactions; Playwright end-to-end tests for flows F1 to F6 as the release gate; manual review of generated packs against a golden reference before each release.

---

## 9. Data model (summary)

| Entity           | Key fields                                                                                   | Notes                                |
| ---------------- | -------------------------------------------------------------------------------------------- | ------------------------------------ |
| organisation     | name, billing status                                                                         | Tenant root; orgId on every document |
| site             | name, address, working days, holidays, closures                                              | Sequence counter for audit chain     |
| user             | name, email, PIN hash (P1), MFA                                                              |                                      |
| membership       | userId, orgId, role                                                                          | One role per org                     |
| rolePermissions  | role → permission keys                                                                       | Editable per RBAC-3                  |
| check            | name, category, input schema, photo policy, assignee, guidance                               | Retired flag, never hard-deleted     |
| scheduleVersion  | checkId, RRULE, due time, grace, effectiveFrom                                               | Versioned per SCH-5                  |
| instance         | checkId, scheduleVersionId, dueAt, state, lateFlag                                           | Generated by scheduler               |
| entry            | instanceId, values, actor, serverTimestamp, photos, exception, supersededBy, amendOf, reason | Immutable                            |
| correctiveAction | entryId, notes, state, resolvedBy/At                                                         |                                      |
| auditEvent       | siteId, seq, hash, prevHash, type, actor, payload, serverTimestamp                           | Server-write only                    |
| guestLink        | siteId, expiry, visitor identity, revoked                                                    |                                      |
| pack             | parameters, storage path, generatedBy/At, chain statement                                    |                                      |

---

## 10. Release plan

| Milestone     | Scope                                                                                                                     | Target         |
| ------------- | ------------------------------------------------------------------------------------------------------------------------- | -------------- |
| M0 · Core     | `@sitelog/core` recurrence, state machine, validation, hash chain, fully tested                                           | Weeks 1 to 2   |
| M1 · Register | Auth, org/site setup, RBAC + matrix, checks and schedules, logging, amendments, audit history UI, GP template pack        | Weeks 3 to 6   |
| M2 · Proof    | Scheduler + missed handling, all P0 alerts and digests, dashboard, audit pack PDF, guest links                            | Weeks 7 to 9   |
| M3 · Launch   | Stripe billing, retention jobs, deliverability hardening, accessibility pass, backup/restore drill, Pembroke pilot begins | Weeks 10 to 12 |
| Pilot         | Four-week parallel run at Pembroke vs paper                                                                               | Weeks 12 to 16 |

**Pilot exit criteria:** zero missed-check false positives from the scheduler; adherence reporting matches the paper record; staff can log unaided after one demonstration; Sandra-equivalent generates a pack unaided; practice agrees to retire paper.

---

## 11. Risks and mitigations

| Risk                                                 | Mitigation                                                                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Paper is "free" and habitual; adoption stalls        | Lead with the monthly preview email and the vaccine-loss saving; pilot testimonial; 20-minute onboarding            |
| Reminder emails hit spam, product silently dies      | ALR-7 is launch-blocking; monitor delivery rates per domain                                                         |
| Scheduler failure stops instance generation silently | NFR-8 external health check with paging                                                                             |
| Shared PCs undermine attribution                     | RBAC-7 kiosk + PIN as early P1; individual magic links reduce shared-login temptation at P0                         |
| Single-founder bandwidth                             | Ruthless P0 line above; domain core first so later work is assembly                                                 |
| Legal exposure in DPA/terms                          | Solicitor review before pilot invoices; ICO registration in M3                                                      |
| Hash chain oversold                                  | Describe precisely: tamper-evident within the platform, verified at export; never claim blockchain-style guarantees |

---

## 12. Open questions

1. Does kiosk + PIN (RBAC-7) need to move into P0 for care homes, where shared workstations dominate? Decide after Pembroke pilot observations.
2. Final pricing: £39/site/month held from the concept doc, validate against pilot willingness-to-pay.
3. Product name and trademark search (SiteLog is a placeholder).
4. Photo retention: same period as their entries, or shorter with a thumbnail retained? Default proposal: same as entry.
5. Should Auditor guest links require an acknowledgement step ("I confirm I am accessing this for inspection purposes")? Cheap to add, likely yes.
6. Hosting: Firebase App Hosting vs Vercel; decide start of M1 on region and operational simplicity.
