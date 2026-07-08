# SiteLog — Architecture (Milestone 1)

Status: implemented, this document reviewed against the code it describes.
Scope: M1 only — landing, signup (password + magic link), organisation
creation, site CRUD, Stripe subscription-per-site with trial, RBAC
scaffolding, append-only hash-chained audit log scaffold.

A handful of design decisions were made or revised during implementation
that this document did not originally anticipate. They're called out inline
where the section they affect is otherwise still accurate, and collected in
full in **§12 Implementation notes (M1 as built)** where the change is
broader than a one-line fix.

Explicitly **not** designed here (interfaces are shaped so they slot in later,
nothing more): checks, RRULE schedules, instance state machine, reading
validation, entries, amendments, corrective actions, scheduler, dashboards,
alerts/notifications delivery, audit packs, guest links, kiosk/PIN mode.

Source of truth for product requirements: `docs/PRD.md`, section 8 and 9. This
document is the technical design that implements them for M1.

---

## 1. Directory tree

```
sitelog/
├── pnpm-workspace.yaml
├── package.json                     # root scripts: build, test, lint, emulators
├── tsconfig.base.json                # strict: true, shared compiler options
├── .eslintrc.cjs                     # import-boundary rules (see §3)
│
├── apps/
│   └── web/                          # Next.js 14+ App Router, TypeScript strict
│       ├── app/
│       │   ├── (marketing)/
│       │   │   └── page.tsx          # landing page
│       │   ├── (auth)/
│       │   │   ├── signup/
│       │   │   ├── verify-email/
│       │   │   ├── login/
│       │   │   └── magic-link/
│       │   ├── (app)/
│       │   │   └── org/[orgId]/
│       │   │       ├── page.tsx              # org home (post-onboarding)
│       │   │       ├── sites/
│       │   │       │   ├── page.tsx
│       │   │       │   ├── new/
│       │   │       │   └── [siteId]/
│       │   │       │       ├── page.tsx
│       │   │       │       ├── settings/
│       │   │       │       └── audit-log/
│       │   │       ├── team/
│       │   │       ├── permissions/
│       │   │       └── billing/
│       │   └── api/
│       │       ├── auth/session/route.ts     # session cookie mint/clear
│       │       └── stripe/webhook/route.ts
│       ├── actions/                  # server actions = application/use-case layer
│       │   ├── organisations/
│       │   │   └── createOrganisation.ts
│       │   ├── sites/
│       │   │   ├── createSite.ts
│       │   │   ├── updateSite.ts
│       │   │   └── retireSite.ts
│       │   ├── membership/
│       │   │   ├── inviteMember.ts
│       │   │   ├── acceptInvite.ts
│       │   │   └── changeRole.ts
│       │   ├── permissions/
│       │   │   └── updateRolePermissions.ts
│       │   └── billing/
│       │       ├── startCheckout.ts
│       │       └── openBillingPortal.ts
│       ├── lib/
│       │   ├── session.ts            # cookie verify/mint (Admin SDK)
│       │   ├── composition-root.ts   # wires concrete repos into use cases
│       │   ├── authorize.ts          # loads actor + calls core policy module
│       │   └── firebase-client.ts    # browser Firebase SDK (auth only)
│       ├── components/
│       ├── proxy.ts                  # coarse auth gate (Next 16 renamed
│       │                             # middleware.ts → proxy.ts; see §5)
│       ├── e2e/                      # Playwright, configured, empty for M1
│       │   └── playwright.config.ts
│       ├── next.config.ts
│       └── package.json
│
├── packages/
│   ├── core/                         # @sitelog/core — zero Firebase/Next imports
│   │   ├── src/
│   │   │   ├── domain/
│   │   │   │   ├── organisation.ts
│   │   │   │   ├── site.ts
│   │   │   │   ├── membership.ts
│   │   │   │   ├── role-permissions.ts
│   │   │   │   ├── audit-event.ts
│   │   │   │   ├── site-billing.ts   # M1 addition, see §9
│   │   │   │   └── stubs/            # M2+ interfaces, shape-only
│   │   │   │       ├── recurrence-rule.ts
│   │   │   │       ├── instance-state-machine.ts
│   │   │   │       └── reading-validator.ts
│   │   │   ├── policy/
│   │   │   │   └── permissions.ts    # the single policy module
│   │   │   ├── audit/
│   │   │   │   ├── canonical-json.ts
│   │   │   │   ├── hash-chain.ts
│   │   │   │   └── verify-chain.ts
│   │   │   ├── ports/
│   │   │   │   ├── clock.ts
│   │   │   │   ├── hashing.ts
│   │   │   │   ├── id-generator.ts
│   │   │   │   ├── notification-dispatcher.ts
│   │   │   │   └── repositories/
│   │   │   │       ├── organisation-repository.ts
│   │   │   │       ├── site-repository.ts
│   │   │   │       ├── site-billing-repository.ts   # M1 addition, see §9
│   │   │   │       ├── membership-repository.ts
│   │   │   │       ├── role-permissions-repository.ts
│   │   │   │       ├── invite-repository.ts
│   │   │   │       └── audit-event-repository.ts
│   │   │   ├── adapters/
│   │   │   │   └── web-crypto-hashing.adapter.ts   # standard Web Crypto, no Node-only APIs
│   │   │   └── testing/              # exported as @sitelog/core/testing
│   │   │       ├── in-memory-repositories.ts
│   │   │       ├── fixed-clock.ts
│   │   │       └── fixtures.ts
│   │   ├── package.json
│   │   └── vitest.config.ts
│   │
│   └── firebase-adapter/             # @sitelog/firebase-adapter — implements core ports
│       ├── src/
│       │   ├── firestore-organisation.repository.ts
│       │   ├── firestore-site.repository.ts
│       │   ├── firestore-membership.repository.ts
│       │   ├── firestore-role-permissions.repository.ts
│       │   ├── firestore-invite.repository.ts
│       │   ├── firestore-audit-event.repository.ts   # transactional append
│       │   ├── admin-app.ts          # Admin SDK singleton (server-only)
│       │   └── collections.ts        # collection path builders (§4)
│       ├── package.json
│       └── vitest.config.ts          # contract tests, run against emulator
│
├── firebase.json                     # repo root, not firebase/ — see §12
├── firestore.rules
├── firestore.indexes.json
├── storage.rules
├── .firebaserc.example                # cp to .firebaserc with a real project ID
│
└── docs/
    ├── PRD.md
    ├── CONTRIBUTING.md
    └── ARCHITECTURE.md
```

Firestore rules tests live at `apps/web` (run via `pnpm --filter @sitelog/web
test:rules` against the emulator, see §10 and `docs/CONTRIBUTING.md`) rather
than in a standalone `firebase/tests/` directory — there is exactly one
package that needs the Admin/client SDK types to write them, and putting
them there avoids a third package whose only job is holding test files.

Turborepo, Nx, and Cloud Functions are deliberately **not** introduced in M1
(see ADR-5, ADR-6). `pnpm-workspace.yaml` plus TypeScript project references
is enough for two packages and one app.

---

## 2. Package boundaries and dependency rules

```
        apps/web  ──────────────┐
           │                     │
           ▼                     ▼
   @sitelog/firebase-adapter   (imports @sitelog/core)
           │
           ▼
      @sitelog/core   (imports nothing framework-specific)
```

Allowed imports (enforced by `eslint-plugin-boundaries` + package.json
`dependencies`, checked in CI):

| Package                                                     | May import                                                                                                 | Must never import                                                                                                   |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `@sitelog/core`                                             | Node/browser standard APIs, `zod`                                                                          | `firebase-admin`, `firebase`, `next`, `react`, anything from `apps/web` or `firebase-adapter`                       |
| `@sitelog/firebase-adapter`                                 | `@sitelog/core`, `firebase-admin`                                                                          | `next`, `react`, `apps/web`                                                                                         |
| `apps/web` server code (`actions/`, `lib/`, route handlers) | `@sitelog/core`, `@sitelog/firebase-adapter`                                                               | —                                                                                                                   |
| `apps/web` client components (`"use client"`)               | `@sitelog/core` (pure policy/types only, for optimistic UI hints), browser Firebase client SDK (auth only) | `@sitelog/firebase-adapter` (guarded with the `server-only` package so an accidental client import fails the build) |

Rationale (Dependency Inversion Principle): `@sitelog/core` defines the
repository and service **interfaces** (ports). `@sitelog/firebase-adapter`
depends on core to implement them — the dependency arrow points from the
concrete (Firestore) to the abstract (core), not the reverse. `apps/web` is
the composition root: the only place concrete adapters are wired into use
cases (`lib/composition-root.ts`). Swapping Firestore for another store later
means writing a new adapter package; core and the use-case layer do not
change.

`firebase-adapter` is a separate package rather than living inside
`apps/web` for three reasons: (1) it will be reused unmodified by Cloud
Functions in M2 (the scheduler needs the same `SiteRepository` and
`AuditEventRepository`), (2) it lets us run **contract tests** — the exact
same test suite executed against `core/testing`'s in-memory fakes and against
the Firestore emulator, proving the adapter is a faithful (Liskov-substitutable)
implementation of the port, and (3) it keeps `apps/web`'s dependency graph
free of Admin SDK types outside of the composition root, which makes the
"client bundle must never contain Admin SDK code" invariant a package
boundary instead of a convention.

---

## 3. SOLID mapping

| Principle | Where it shows up                                                                                                                                                                                                                                                                                                                                                                                                |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **SRP**   | `Site`, `Organisation`, `Membership` are separate domain modules, each with one reason to change. Audit sequencing/hashing lives in `audit/hash-chain.ts`, entirely separate from the entities it describes. The invite lifecycle is its own `Invite` type/repository rather than being folded into `Membership` (an invite has no `userId` yet; conflating them would give `Membership` two reasons to change). |
| **OCP**   | `PermissionKey` is an open union; new keys (M2: `packs.export` already listed, future ones) are added without touching `can()`. New audit event types are added to a discriminated union without changing `hash-chain.ts`, which only operates on canonical bytes. New repository adapters can be added without changing core.                                                                                   |
| **LSP**   | Every `*Repository` interface has two implementations in M1 (Firestore, in-memory fake) that must pass the same contract test suite — this is exactly what LSP requires and it's checked by CI, not just asserted.                                                                                                                                                                                               |
| **ISP**   | Repositories are split per aggregate (`SiteRepository`, `MembershipRepository`, ...) rather than one fat `Datastore` interface, so a use case (e.g. `createSite`) only depends on the two or three ports it actually needs. `NotificationDispatcher` is a single-method interface, not bundled with unrelated concerns.                                                                                          |
| **DIP**   | Use cases (server actions) depend on core's port interfaces, not on `firebase-adapter` or `firestore` types directly — enforced by the import boundary in §2. The permission policy module is injected with a `RolePermissionsMatrix` value rather than reaching into Firestore itself, so it is usable, unmodified, in the browser for optimistic UI.                                                           |

---

## 4. Data model — Firestore collections (M1)

Region: **europe-west2** for Firestore and Cloud Storage (NFR-6).

```
organisations/{orgId}
  name: string
  billingContactUserId: string
  createdAt: Timestamp
  createdBy: string (uid)

organisations/{orgId}/sites/{siteId}
  name: string
  address: { line1, line2?, city, postcode, country }
  timezone: string                    # IANA, default "Europe/London"
  workingDays: number[]               # ISO weekday 1..7, default [1,2,3,4,5]
  bankHolidayRegion: "england-and-wales" | "none"
  bankHolidayOverrides: { date: string /* YYYY-MM-DD */, action: "add"|"remove" }[]
  closures: { date: string, reason: string }[]   # ad-hoc, small array, see ADR-4
  status: "active" | "retired"
  retiredAt: Timestamp | null
  billing: {
    stripeCustomerId: string | null
    stripeSubscriptionId: string | null
    status: "trialing" | "active" | "trial_expired" | "past_due" | "canceled"
    trialEndsAt: Timestamp
    currentPeriodEnd: Timestamp | null
  }
  createdAt: Timestamp
  createdBy: string (uid)

organisations/{orgId}/sites/{siteId}/_auditChain/state      # single doc, see ADR-3
  lastSeq: number                     # 0 if no events yet
  lastHash: string | null

organisations/{orgId}/sites/{siteId}/auditEvents/{paddedSeq}   # paddedSeq = seq, 10-digit zero-padded string
  seq: number
  type: string                        # "site.created" | "permission.changed" | "user.invited" | "auth.login" | ...
  actor: { kind: "user" | "guest" | "system", id: string | null, name: string }
  payload: object                     # event-specific, see §6
  prevHash: string | null             # null only for seq 1
  hash: string                        # sha256 hex
  timestamp: Timestamp                # see §6 for how this is derived
  description: string                 # human-readable, NOT part of the hashed content

organisations/{orgId}/_auditChain/state       # M1 addition, not in the original
organisations/{orgId}/auditEvents/{paddedSeq}   # design — see §12 "Org-level audit chain"

organisations/{orgId}/members/{userId}
  orgId: string
  userId: string
  email: string                       # denormalized for display
  role: "owner" | "manager" | "staff" | "auditor"
  status: "active"
  createdAt: Timestamp
  invitedBy: string (uid)

organisations/{orgId}/invites/{inviteId}
  orgId: string
  email: string
  role: "manager" | "staff" | "auditor"   # owner cannot be invited directly
  token: string                       # opaque, used in the invite link
  status: "pending" | "accepted" | "expired" | "revoked"
  expiresAt: Timestamp                # createdAt + 14 days, per RBAC-5
  createdAt: Timestamp
  createdBy: string (uid)

organisations/{orgId}/rolePermissions/{role}     # role in {"manager","staff","auditor"}; owner is implicit, not stored
  permissions: string[]               # PermissionKey[]
  updatedAt: Timestamp
  updatedBy: string (uid)

users/{userId}
  email: string
  displayName: string
  emailVerified: boolean
  createdAt: Timestamp

users/{userId}/orgs/{orgId}           # denormalized membership mirror, see ADR-2
  role: string
  orgName: string
  siteCount: number
```

Reserved paths for later milestones (not created in M1, listed so the M2
data model is additive, not a migration):
`.../sites/{siteId}/checks/{checkId}`,
`.../checks/{checkId}/scheduleVersions/{versionId}`,
`.../sites/{siteId}/instances/{instanceId}`,
`.../instances/{instanceId}/entries/{entryId}`,
`.../sites/{siteId}/guestLinks/{linkId}`,
`.../sites/{siteId}/packs/{packId}`.

---

## 5. Auth and session design

**Providers.** Firebase Auth, email/password and email-link (magic link),
both enabled from launch per ORG-1.

**Signup flow.**

1. Client SDK `createUserWithEmailAndPassword`, then `sendEmailVerification`.
2. A Route Handler (`/api/auth/session`, called right after sign-in) verifies
   the fresh ID token via Admin SDK and upserts `users/{uid}` — this is the
   _only_ place a user profile doc is created, avoiding the need for a
   Cloud Functions `onCreate` auth trigger in M1 (ADR-6).
3. Organisation creation (`createOrganisation` server action) is blocked
   until `emailVerified === true` on the decoded token; magic-link sign-in
   is inherently verified (possession of the email proves ownership), so no
   extra gate applies to that path.

**Session cookies (not raw ID tokens).** After client sign-in, the client
POSTs the Firebase ID token to `/api/auth/session`. The server verifies it
with the Admin SDK and calls `getAuth().createSessionCookie(idToken,
{ expiresIn: 12h })`, then sets it as an `httpOnly`, `Secure`, `SameSite=Lax`
cookie. Every Server Component, Server Action and Route Handler reads this
cookie and calls `getAuth().verifySessionCookie(cookie, checkRevoked=true)`
to get the trusted `uid` — this is the **only** identity source the server
trusts; nothing in the write path ever accepts a client-asserted user id.

**12-hour idle expiry (NFR-5), as built.** Firebase session cookies only
support a fixed absolute `expiresIn`, not a sliding idle timer, so M1
approximates idle expiry with a rolling reissue — but the reissue is
**client-driven**, not middleware-driven as originally sketched here.
`proxy.ts` (Next 16's renamed `middleware.ts`, see §12) only ever sees the
opaque session cookie and cannot mint a fresh one itself: minting requires a
fresh Firebase ID token, which only the browser SDK can produce (it holds
the refresh token). Instead, `SessionReissuer` (`src/components/
session-reissuer.tsx`), a client component mounted in the authenticated app
shell, polls every 15 minutes and calls `/api/auth/session` again to mint a
fresh 12h cookie — but only if the user has interacted (pointer or keyboard
event, or a tab returning to visibility) within the last **1 hour**. An
unattended tab past that 1-hour idle cutoff stops refreshing and the cookie
simply lapses at its 12h mark, redirecting to `/login` on the next request
(security audit finding H1: a walked-away session on a shared workstation
must not be able to keep itself alive indefinitely by virtue of a
background timer alone). `proxy.ts` itself only gates on cookie _presence_
— an absent cookie redirects to `/login` — and remains a courtesy layer;
every server action and page still calls `getSession()`/`authorize()` as
the actual enforcement point. This is still a pragmatic approximation of
idle tracking, not literal last-activity persisted server-side; if a
stricter guarantee is required later, add a `lastActiveAt` field checked
per request instead of relying on the client's polling loop.

**Revocation.** Role changes and any security-sensitive event call
`getAuth().revokeRefreshTokens(uid)`, which `verifySessionCookie(...,
checkRevoked=true)` honours on the next request — used, for example, when an
Owner removes a member's access.

**Org context in the URL, not the session.** A user may belong to more than
one organisation, so "current org" is a route segment
(`/org/[orgId]/...`), never implicit session state. Every server action
receives `orgId` explicitly and re-derives the actor's role for _that_ org
from `organisations/{orgId}/members/{uid}` (or its mirror at
`users/{uid}/orgs/{orgId}`) — it is never assumed from a previous request.

---

## 6. Write path: permission check → mutation → audit append

All mutations in M1 go through Next.js **Server Actions** (no Cloud
Functions needed yet — see ADR-6). Every one follows the same shape:

```
1. authenticate()        → uid from the verified session cookie
2. authorize(uid, orgId, permissionKey)
                          → load actor's role (+ site billing status if the
                            action is site-scoped) and call core's
                            policy.can(...). Throws ForbiddenError → 403.
3. validate(input)        → zod schema, in the server action or a thin
                             app-layer validator; core stays free of zod
                             errors leaking into its own types if we want
                             pure functions, but zod itself has zero
                             framework deps so it's acceptable inside core too.
4. runTransaction(async (tx) => {
     const timestamp = new Date()              // captured fresh per attempt,
                                                  // see "hash + timestamp" below
     const chainState = await tx.get(auditChainStateRef)
     const domainResult = SiteAggregate.create(input)   // pure, from @sitelog/core
     tx.set(siteDocRef, toFirestore(domainResult))

     const seq = chainState.lastSeq + 1
     const canonicalPayload = buildCanonicalPayload({ seq, type: "site.created",
       actor, payload: domainResult.auditPayload, prevHash: chainState.lastHash,
       timestampIso: timestamp.toISOString() })
     const hash = await hashing.sha256Hex(chainState.lastHash ?? "GENESIS", canonicalJson(canonicalPayload))

     tx.set(auditEventRef(seq), { seq, type: "site.created", actor,
       payload: domainResult.auditPayload, prevHash: chainState.lastHash,
       hash, timestamp: Timestamp.fromDate(timestamp),
       description: describe("site.created", domainResult.auditPayload) })
     tx.set(auditChainStateRef, { lastSeq: seq, lastHash: hash })
   })
5. revalidatePath(...) / return result
```

If step 4 throws for any reason — including a failed write partway through —
the whole transaction aborts and **nothing** is committed: the mutation and
its audit event are atomic, satisfying AUD-4 exactly ("an entry save that
fails to write its audit event rolls back entirely").

```mermaid
sequenceDiagram
    participant U as Browser
    participant SA as Server Action
    participant P as core: policy.can()
    participant FS as Firestore (Admin SDK, tx)
    U->>SA: submit form (createSite)
    SA->>SA: verify session cookie → uid
    SA->>P: can(role, "schedules.manage" ...)
    P-->>SA: allow / deny
    SA->>FS: tx.get(_auditChain/state)
    SA->>SA: compute domain result (pure, core)
    SA->>SA: hash = sha256(prevHash + canonicalJSON(event))
    SA->>FS: tx.set(site), tx.set(auditEvents/{seq}), tx.set(_auditChain/state)
    FS-->>SA: commit
    SA-->>U: success (revalidate)
```

**Clients never call Firestore directly for writes.** The web app's browser
bundle only uses the Firebase client SDK for Auth (sign-in, sign-up,
send-verification). All reads in M1 also go through the server (Server
Components using the Admin SDK) rather than client-side `onSnapshot`
listeners, so there is a single, consistent enforcement point. Firestore
Security Rules are still written and covered by emulator tests in CI
(NFR-5) as defense-in-depth and because M2 dashboards are expected to use
realtime listeners directly from the browser — at that point rules become
the _only_ enforcement layer for those reads, so they must already be
correct and tested. Rules read the same `rolePermissions` documents the
server reads (§7), so there is one source of truth, not two hand-maintained
copies that can drift.

### Resolving the `serverTimestamp()` vs. hash-chain tension

Firestore's `FieldValue.serverTimestamp()` is a write-time sentinel: its
resolved value isn't known until the transaction commits, so it cannot be
included in the canonical JSON that gets hashed _before_ the write.

**Resolution:** the audit event's `timestamp` is **not** a Firestore
`serverTimestamp()` sentinel. It is `new Date()`, captured at the top of the
transaction's update function (re-captured on each optimistic-concurrency
retry Firestore may perform), executed inside the trusted server-side
runtime (a Vercel Node.js serverless function using the Admin SDK — never
the browser, never a value the client can influence). That single `Date`
instance is used for both (a) the ISO-8601 string folded into the canonical
JSON that gets hashed, and (b) the `Timestamp.fromDate(...)` value stored in
the same document, so the two never disagree. This _is_ a server timestamp
per LOG-3/LOG-6 — it is simply generated by our own trusted server clock
rather than Firestore's internal commit clock. Other, non-hashed fields
(e.g. `createdAt` on `Organisation`) are free to keep using
`serverTimestamp()` for its usual benefits (true commit-time accuracy, no
clock-skew concerns) since they aren't part of any hashed content.

**Trust model, stated plainly:** the audit timestamp is only as trustworthy
as the server that generated it — a first-party Vercel serverless function
running our own code, with an NTP-synchronised clock, that the customer and
their staff cannot reach. This matches the PRD's own framing (§11 risk:
"describe precisely: tamper-evident within the platform... never claim
blockchain-style guarantees"). It is not a third-party-witnessed timestamp;
it does not need to be for M1's purpose, which is to make in-platform
rewriting detectable, not to produce forensic-grade external proof.

---

## 7. Hash chain design

**Ports (in `@sitelog/core/ports/hashing.ts`):**

```ts
export interface HashingPort {
  sha256Hex(prevHash: string, canonicalPayload: string): Promise<string>;
}
```

**Adapter:** `core/adapters/web-crypto-hashing.adapter.ts` implements this
using `globalThis.crypto.subtle.digest("SHA-256", ...)`. This is a single
adapter, not one per runtime — Node 20+ exposes the Web Crypto API as a
global, identically to browsers, so the _same_ implementation runs in
server actions, in the Firestore emulator test process, and (for future
client-side "preview my hash before I submit" affordances, not needed in
M1) in the browser. It has no Node-specific or Firebase import, so it
lives in core without breaking the "zero framework imports" rule — it only
depends on a web platform standard.

**Canonical JSON specification** (`core/audit/canonical-json.ts`):

1. Object keys sorted lexicographically (JS default string comparison),
   recursively, at every nesting level.
2. No insignificant whitespace — equivalent to `JSON.stringify(value)` with
   no `space` argument, after key sorting.
3. `undefined` values are never emitted; use explicit `null`.
4. Numbers use standard JSON number formatting; `NaN`/`Infinity` are
   rejected at the type boundary before this function is ever called.
5. Timestamps are serialised as ISO-8601 strings in UTC with millisecond
   precision (`"2026-07-08T09:14:03.512Z"`), never as a Firestore
   `Timestamp` object or epoch number, so the same value round-trips
   identically regardless of SDK.
6. Strings are hashed as their UTF-8 byte representation.
7. Only a fixed, explicit subset of fields is part of the canonical
   payload — `seq`, `type`, `actor`, `payload`, `prevHash`, `timestamp` —
   defined by a dedicated `AuditEventCanonicalPayload` type, distinct from
   the full Firestore document. Display-only fields (`description`) are
   deliberately excluded from the hash so that a future copy fix to a
   human-readable label can never be mistaken for tampering.

**Chain construction:**

```
hash(n) = SHA256( bytes(prevHash(n-1) ?? "GENESIS") || bytes(canonicalJson(event(n))) )
```

hex-encoded, lowercase. `prevHash(1)` is `null`, and `"GENESIS"` is used as
the literal input in its place so seq 1 is still deterministically
verifiable and distinguishable from a chain that starts mid-sequence.

**Verification** (`core/audit/verify-chain.ts`): a pure function taking an
ordered array of stored events and recomputing each hash from its
`(prevHash, canonicalPayload)`, returning either `{ intact: true }` or
`{ intact: false, brokenAtSeq: N }`. It depends only on `HashingPort`, so
it is unit-testable without Firestore and reusable, unmodified, by the M2
"Verify chain" UI action and by pack generation's embedded verification
statement.

**Sequence counter placement (`_auditChain/state`, not a field on the site
document — see ADR-3):** kept as its own single-purpose document so that
unrelated site metadata writes (renaming a site, editing working days)
never contend for the same document in a transaction as an audit append,
and so the audit subsystem has exactly one document whose job is "what is
the last committed link in this site's chain."

**Document ID scheme:** `auditEvents/{paddedSeq}`, where `paddedSeq` is the
sequence number zero-padded to 10 digits (`"0000000001"`). This makes
lexicographic document-ID ordering match numeric ordering, so chain
verification can either page through `orderBy(seq)` or fetch a known range
of document IDs directly with `get()` — useful for "verify sequence range
500–600 for this pack" without a query.

---

## 8. Permission policy module

Single module, `@sitelog/core/policy/permissions.ts`, consumed by three
callers: UI (courtesy hiding of controls), server actions (authoritative
check), and Firestore rules (defense-in-depth, reading the same stored
matrix — see below). RBAC-2's launch key set:

```ts
export type PermissionKey =
  | 'dashboard.view'
  | 'checks.log'
  | 'checks.amend'
  | 'schedules.manage'
  | 'history.view'
  | 'packs.export'
  | 'team.view'
  | 'team.manage'
  | 'permissions.manage'
  | 'sites.manage';

export type Role = 'owner' | 'manager' | 'staff' | 'auditor';

export const DEFAULT_ROLE_PERMISSIONS: Record<Exclude<Role, 'owner'>, PermissionKey[]> = {
  manager: [
    'dashboard.view',
    'checks.log',
    'checks.amend',
    'schedules.manage',
    'history.view',
    'packs.export',
    'team.view',
    'team.manage',
    'sites.manage',
  ],
  staff: ['dashboard.view', 'checks.log'],
  auditor: ['dashboard.view', 'history.view'],
};
```

> **M1 addition:** `sites.manage` was not in RBAC-2's original launch set
> (PRD §5.2). Site create/retire/settings needed a permission key and none
> of the nine original keys fit, so a tenth key was added — defaulted to
> Owner + Manager, matching the rest of the site-administration keys. See
> `docs/plan/milestone-1.md`'s "Orchestrator decisions" and
> `packages/core/src/policy/permissions.ts`.

```ts
export function can(
  ctx: {
    role: Role;
    matrix: Record<Exclude<Role, 'owner'>, PermissionKey[]>;
    billingStatus: BillingStatus;
  },
  key: PermissionKey,
): boolean {
  if (isReadOnlyBilling(ctx.billingStatus) && !READ_ONLY_ALLOWED.has(key)) return false;
  if (ctx.role === 'owner') return true; // never reducible, prevents lockout (RBAC-3)
  return (ctx.matrix[ctx.role] ?? DEFAULT_ROLE_PERMISSIONS[ctx.role]).includes(key);
}
```

**One source of truth, not a duplicated copy.** The _evaluation function_
(`can`) is a pure, hand-written module — small enough to also hand-port to
rules language directly (it is a single array-membership check plus an
owner short-circuit). But the _data_ it evaluates against —
`organisations/{orgId}/rolePermissions/{role}` — is the **same Firestore
document** read by both the server action (via `RolePermissionsRepository`)
and by Firestore rules (via `get()`), seeded from
`DEFAULT_ROLE_PERMISSIONS` at org-creation time and mutated only through
`updateRolePermissions` (which itself writes a `permission.changed` audit
event in the same transaction, per RBAC-3). There is exactly one place the
matrix is stored; the two code paths that _read_ it are kept in sync by a
shared emulator-rules test that asserts, for every `(role, key)` pair, that
`can()`'s answer matches what a rules-gated write actually allows.

**Trial/read-only enforcement is a policy concern, not scattered
booleans.** `can()` takes `billingStatus` and, if the site is
`trial_expired`/`past_due`/`canceled`, collapses the effective permission
set to `READ_ONLY_ALLOWED = {"dashboard.view", "history.view"}` regardless
of role — this is how BIL-1's "trial expiry moves the site to read-only"
is actually implemented, in one place, rather than as an `if` scattered
across every mutation. Billing-page access itself is **not** a
`PermissionKey` at all: `BIL-2` requires Owner-only access, and RBAC-3
already guarantees Owner permissions can't be reduced, so billing routes
are gated by `role === "owner"` directly rather than by an editable
permission (an Owner must never be able to accidentally lock themselves out
of fixing billing).

---

## 9. Billing (Stripe)

- **One Stripe Customer per Organisation**, **one Stripe Subscription per
  active Site** (a subscription's metadata carries `{ orgId, siteId }`),
  matching BIL-1 literally and keeping "is this site read-only" a
  self-contained question answerable from that site's own `billing` map,
  with no cross-site reasoning required.
- **True no-card trial.** No Stripe object is created at site-creation time.
  `site.billing = { status: "trialing", trialEndsAt: now + 30d,
stripeCustomerId: null, stripeSubscriptionId: null }`. Nothing is charged
  and no card is collected during this period, satisfying BIL-1 exactly.
- **Starting to pay mid-trial.** When the Owner opens billing and completes
  Stripe Checkout (`mode: "subscription"`), we pass Stripe's own
  `subscription_data.trial_end` as the _original_ `trialEndsAt` (not "now"),
  so a card added on day 10 doesn't get charged until day 30 — the
  customer's 30-day promise is honoured exactly once, by Stripe, instead of
  being re-implemented as two separate trial concepts.
- **Trial expiry → read-only.** Checked lazily, as designed. As built, this
  is a dedicated port + pure function rather than an inline `authorize()`
  read: `SiteBillingRepository` (`packages/core/src/ports/repositories/
site-billing-repository.ts`) loads the site's raw `SiteBilling`, and
  `resolveEffectiveBillingStatus(billing, now)`
  (`packages/core/src/domain/site-billing.ts`) — a pure core function, unit
  tested on its own — collapses it to `"trial_expired"` if `trialEndsAt` has
  passed with no subscription attached, otherwise passes the stored status
  through unchanged. `authorize()` calls this and feeds the result to
  `can()` as `billingStatus`, keyed off an optional `siteId` on
  `AuthorizeOptions` (site-scoped permission checks pass it; org-level ones,
  e.g. `team.manage`, omit it and resolve to `"active"` — no single site's
  billing should gate an org-wide action). No scheduled job persists the
  transition in M1 (a scheduled sweep for reporting/dashboards is an M2
  concern once Cloud Functions exist) — the effective status is recomputed
  on every read.
- **Webhook:** `apps/web/app/api/stripe/webhook/route.ts`, a Next.js Route
  Handler (not a Cloud Function — see ADR-6), verifies the Stripe signature
  and handles `checkout.session.completed`,
  `customer.subscription.updated`, `customer.subscription.deleted`,
  `invoice.payment_failed`. Each handler updates `site.billing` via the same
  transactional write-path shape as §6 (recommended, not one of the four
  named M1 audit event types, but trivial to add as `site.billing_changed`
  using the same scaffold — flagged here as a near-term addition, not a
  structural change).
- **Region note:** the webhook route and other server actions are pinned to
  Vercel's `lhr1` (London) region — the closest available to
  `europe-west2` — to keep Admin SDK round-trips low-latency (see ADR-1).

---

## 10. Testing architecture

| Layer                                   | Tool                                                                    | What it covers                                                                                                                                                                                                                                           |
| --------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@sitelog/core`                         | Vitest                                                                  | Canonical JSON, hash chain construction/verification, permission policy (`can()` truth table), domain factory functions. Pure, no I/O, no mocks needed.                                                                                                  |
| `apps/web` (`src/lib/bank-holidays.ts`) | Vitest                                                                  | The England & Wales bank holiday dataset — reference data, not a core concern; see §12.                                                                                                                                                                  |
| `@sitelog/firebase-adapter`             | Vitest + Firestore emulator                                             | Contract tests: identical spec files run against `core/testing`'s in-memory fakes and against the emulator-backed adapters, asserting both satisfy the same repository interface (LSP, see §3).                                                          |
| `apps/web` server actions               | Vitest                                                                  | Each action tested with `core/testing`'s in-memory repositories and a fixed clock/hash adapter injected via the composition root — permission-denied paths, transactional-rollback-on-failure paths, and the happy path, all without touching Firestore. |
| `firebase/` rules                       | `@firebase/rules-unit-testing`, run via `firebase emulators:exec` in CI | Org isolation (a member of org A can never read/write org B's documents), audit collection is server-write-only from the client SDK's perspective, `rolePermissions` lookups match `can()`'s truth table (the shared fixture mentioned in §8).           |
| `apps/web/e2e`                          | Playwright                                                              | **Configured, not populated in M1** — `playwright.config.ts` present, CI runs it as a no-op smoke placeholder so the pipeline stage exists before F1–F6 specs land in M2/M3.                                                                             |

---

## 11. ADRs

### ADR-1: Hosting — Vercel for `apps/web`

**Context.** PRD §8/open question 6 left hosting undecided between Firebase
App Hosting and Vercel.

**Decision.** Host `apps/web` on Vercel. Firebase (Auth, Firestore, Cloud
Storage) remains the backend, region `europe-west2`; Stripe webhooks land on
a Vercel Route Handler; server actions run as Vercel serverless functions
using the Admin SDK. Pin function region to `lhr1` (London) to minimise
round-trip latency to `europe-west2`.

**Consequences.** Best-in-class Next.js DX (preview deployments per PR,
App Router support tracks upstream fastest), at the cost of a two-console
operational story (Vercel + Firebase/GCP) instead of one, and a small,
irreducible cross-cloud latency hop (London↔Belgium, low tens of ms) on
every Admin SDK call that Firebase App Hosting would have avoided by
co-locating compute and database.

**Alternative rejected.** Firebase App Hosting — single console, same-region
compute, simpler secrets story. Rejected per explicit instruction for this
milestone; the adapter-package boundary (§2) keeps this reversible: moving
`apps/web` to App Hosting later touches deployment config only, not the
domain or repository code.

### ADR-2: Membership mirror at `users/{uid}/orgs/{orgId}`

**Context.** A user can belong to multiple organisations. "Which orgs am I
in" needs to be cheap to query, and Firestore security rules need a cheap
way to check "is this uid a member of this org and what's their role"
without a collection-group query (expensive to author correctly and to
index safely for multi-tenant isolation).

**Decision.** `organisations/{orgId}/members/{userId}` is the source of
truth; `users/{userId}/orgs/{orgId}` is a denormalized, same-transaction
mirror written whenever membership is created or a role changes.

**Consequences.** Rules can `get()` a single known-path document instead of
running a collection-group query, and "list my orgs" is a direct
subcollection read. Trade-off: two documents describing one fact, kept
consistent only because every membership-mutating server action writes both
inside one transaction — a real but bounded and testable risk (covered by
the same transactional-write contract tests as §10).

**Alternative rejected.** Collection-group query on `members` filtered by
`userId`. Rejected because Firestore collection-group queries in security
rules are both harder to write correctly for tenant isolation and slower on
the read path than a direct document `get()`, for no benefit at this scale.

### ADR-3: Audit sequence counter as its own document, not a site field

**Context.** The hash chain needs a per-site monotonic sequence number, read
and incremented inside the same transaction as every audited mutation
(AUD-1, AUD-4).

**Decision.** Store `{ lastSeq, lastHash }` at
`sites/{siteId}/_auditChain/state`, a single-purpose document, rather than
as fields on the `site` document itself.

**Consequences.** Any transaction that appends an audit event only needs to
read/write this tiny document plus whatever domain document it's mutating —
it never contends with, or is invalidated by, unrelated site-metadata edits
(renaming a site, changing working days) happening concurrently, which
would otherwise force retries on every audited write. It also keeps `Site`
free of a "reason to change" that has nothing to do with being a site (SRP,
§3).

**Alternative rejected.** `lastSeq`/`lastHash` as fields on the `site` doc.
Simpler (one fewer document) but couples two unrelated write patterns onto
one document, and was rejected for that reason.

### ADR-4: Closures/holiday overrides as arrays on the site document

**Context.** ORG-2/ORG-5 need working days, a bank holiday calendar and
ad-hoc closures per site.

**Decision.** Store `workingDays`, `bankHolidayOverrides` and `closures` as
arrays directly on the `site` document for M1, not as subcollections.

**Consequences.** Simpler reads (no extra round trip to build a site's
calendar) and simpler rules. Bounded by realistic scale — dozens of
closures a year, not thousands — so the 1 MB document limit is not a
practical concern. If a site accumulates many years of closures this may
need to move to a subcollection; flagged as a future migration, not
designed further here.

### ADR-5: No Turborepo/Nx for M1

**Context.** Two packages and one app do not yet have a build-graph problem
worth solving with additional tooling.

**Decision.** pnpm workspaces + TypeScript project references only.

**Consequences.** One less tool to configure and keep working in CI.
Revisit once `functions/` (M2) and possibly a `mobile/` app exist and
incremental/cached builds start to matter.

### ADR-6: No Cloud Functions in M1

**Context.** The PRD's target architecture (§8) includes Cloud Functions for
scheduled instance generation, escalation timers, email fan-out and PDF
generation — all M2/M3 concerns. M1 needs a user-profile-on-signup step and
a Stripe webhook handler, neither of which requires a background trigger.

**Decision.** User profile creation happens synchronously inside the
`/api/auth/session` Route Handler (a normal request, not an `onCreate` Auth
trigger); the Stripe webhook is a Route Handler, not a Functions HTTP
trigger.

**Consequences.** M1 has one fewer deployable, one fewer IAM surface, and
one fewer place for the "silently dead" failure mode NFR-8 specifically
warns about (a dead Function is invisible; a failed Route Handler request
is visible in Vercel's own request logs immediately). The M2 scheduler will
need Cloud Functions (or Cloud Scheduler + a Vercel cron route) — decided
when that milestone starts, not here. `@sitelog/firebase-adapter` is
already shaped so those Functions can reuse the same repositories.

### ADR-7: Hashing via the Web Crypto API, one adapter for all runtimes

**Context.** `@sitelog/core` must have zero Firebase or framework imports
but still needs SHA-256. Node's `crypto` module is Node-only; using it
directly in core would silently break if any core function were ever
imported into a browser bundle (e.g. for optimistic client-side hash
preview).

**Decision.** Define a `HashingPort` interface in core and implement it
with `globalThis.crypto.subtle.digest`, the standard Web Crypto API,
available as a global in both Node 20+ and all target browsers.

**Consequences.** One adapter, not two; core's "zero framework imports"
rule holds because Web Crypto is a platform standard, not a
Node-or-Firebase-specific import. If a future runtime lacks Web Crypto
(unlikely for the targeted stack), a second adapter can be added behind the
same port without touching any calling code.

**Alternative rejected.** Node's `crypto` module with a browser-only shim.
Rejected as unnecessary complexity given Web Crypto's availability on both
sides.

---

## 12. Implementation notes (M1 as built)

This section records deviations from the design above that came up during
implementation — either the design didn't anticipate the situation, or a
constraint (a framework upgrade, a security review finding) forced a
different answer. Where a fix was a one-line correction it was made inline
above instead; this section is for changes with enough surface area that an
inline edit would have buried the reasoning.

**Firebase config files live at the repo root, not under `firebase/`.**
`firebase.json`, `firestore.rules`, `firestore.indexes.json`,
`storage.rules` and `.firebaserc.example` are all at the repository root
(§1's tree is corrected above). The Firebase CLI's default project-root
discovery expects `firebase.json` at the directory you run it from; nesting
it under `firebase/` would mean every `firebase` CLI invocation needs `--config
firebase/firebase.json` or a `cd`, for no benefit — there's exactly one
Firebase project for the whole monorepo, so there's no case where scoping
these files to a subdirectory was actually necessary.

**Next 16 renamed `middleware.ts` to `proxy.ts`.** The framework version
pinned in `apps/web/package.json` (`next@16.2.10`) ships this rename;
`apps/web/AGENTS.md` flags it explicitly for anyone working in that
package. The file's job is unchanged from §1/§5's original description (a
coarse, cookie-presence-only auth gate — never the authoritative check),
only the filename and the framework's default runtime for it (Node.js, not
Edge) changed. See the corrected §5 above for the session-reissue mechanism,
which also changed shape (client-driven, not middleware-driven).

**Webpack is forced over Turbopack, via `next dev --webpack` / `next build
--webpack`** (`apps/web/package.json` scripts), not left as Next 16's
default. Reason: `@sitelog/core` and `@sitelog/firebase-adapter` write
relative imports with an explicit `.js` extension pointing at `.ts` source
files (the standard TypeScript `moduleResolution: "bundler"` convention —
see each package's `tsconfig.json`). Turbopack's dev-time transpilation of
workspace packages didn't reliably resolve those `.js`-pointing-at-`.ts`
specifiers during implementation; webpack does, once given an explicit
`extensionAlias: { ".js": [".js", ".ts", ".tsx"] }` in `next.config.ts`
(`experimental.extensionAlias`), which tells the bundler to also try `.ts`/
`.tsx` when a literal `.js` specifier doesn't resolve. Revisit when
Turbopack's workspace-package handling of this pattern is confirmed stable;
until then, `--webpack` is a deliberate, documented choice, not an
oversight.

**An org-level audit chain was added at `organisations/{orgId}/_auditChain`
and `organisations/{orgId}/auditEvents`.** §4's original data model only
defined a per-site chain, but `auth.login` (one of AUD-2's launch event
types) has no natural site to attach to — a user logs in to an
organisation-scoped account, not to a specific site, and may hold
memberships in several organisations at once. Rather than inventing a new
chain shape, the org-level chain reuses `@sitelog/core`'s
`appendAuditEvent`/`ChainState`/`AuditEvent` primitives unmodified, with
`AuditEvent.siteId` populated with the literal string `"org"`
(`ORG_LEVEL_CHAIN_SCOPE_ID` in `packages/firebase-adapter/src/
collections.ts`) so the field is never left ambiguous with a real site id.
`firestore.rules` extends its audit-collection handling (write:false
unconditionally, read-gated by `history.view`) to this path identically to
the per-site chain. On login, `/api/auth/session`'s `POST` handler
(`apps/web/src/app/api/auth/session/route.ts`) writes one `auth.login`
event per organisation the user is already a member of; a brand-new user
with no org yet gets none (their first org-creation flow produces its own
events instead).

**`sites.manage` was added as a tenth permission key**, not present in
RBAC-2's original nine-key launch set. Site create/retire/settings needed a
permission key and none of the original nine fit cleanly; see the inline
note in §8 above and `packages/core/src/policy/permissions.ts`.

**`SiteBillingRepository` + `resolveEffectiveBillingStatus` implement BIL-1's
read-time trial-expiry check** as a dedicated port and pure function
(`packages/core/src/ports/repositories/site-billing-repository.ts`,
`packages/core/src/domain/site-billing.ts`) rather than as an inline read
inside `authorize()`. See the corrected §9 above for the full wiring,
including the `siteId`-optional `AuthorizeOptions` parameter that
distinguishes site-scoped permission checks from org-level ones.

**Session reissue is client-driven and activity-gated**, not a
`middleware.ts`/`proxy.ts` concern as §5 originally sketched — corrected in
place above. In summary: `SessionReissuer` (`apps/web/src/components/
session-reissuer.tsx`), a client component, reissues the session cookie
every 15 minutes but only while the user has interacted within the last
hour; idle past that 1-hour cutoff, within the cookie's 12-hour absolute
lifetime, the reissue stops and the cookie is left to expire (security
audit finding H1 — an unattended shared-workstation tab must not be able to
keep a session alive indefinitely on its own).

**The England & Wales bank holiday dataset lives in `apps/web/src/lib/
bank-holidays.ts`, not in `@sitelog/core`.** `Site`'s core domain type
(`packages/core/src/domain/site.ts`) only stores a `bankHolidayRegion`
selector and caller-supplied overrides — the calendar of which dates a
region actually implies is treated as UI-layer reference data, kept
deliberately out of core so that a later region addition (Scotland,
Northern Ireland) or an annual data refresh never touches the pure package.
§1's tree and §10's testing table are corrected above.
