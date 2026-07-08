# Contributing to SiteLog

This is a TDD codebase. The expectation isn't "write tests eventually" — it's red, green, refactor, in that order, for every change. What "strict" means varies by package; read the section for the part of the tree you're touching before you start.

## Workflow per package

### `packages/core` — strict TDD, property tests where an invariant exists

`@sitelog/core` is the product's contract (recurrence, permission policy, hash chain, adherence math). Write the failing test first. For anything with a genuine invariant — the hash chain, canonical JSON serialisation, the recurrence engine once it lands — add a `fast-check` property test alongside the example-based ones. See `packages/core/test/audit/verify-chain.test.ts` for the shape: an arbitrary generates random valid event sequences, and the property under test ("tampering with event N breaks verification at exactly N, a clean chain always verifies") holds for all of them, not just the examples you thought of.

Run it:

```bash
pnpm --filter @sitelog/core test
```

Coverage target: near-total. This package has zero I/O and no framework to mock — there's no excuse for an untested branch.

### `apps/web` server actions — permission-denied + happy path, minimum

Every server action needs at least two tests: a request from an actor who lacks the required permission (asserting a `forbidden`/403-shaped result, never a silent no-op or partial write), and the happy path. Where the action is transactional, also test that a failure partway through the transaction rolls back cleanly rather than leaving a partial write.

Use `apps/web/src/actions/__test-support__/fake-composition-root.ts` to inject fake repositories, a fixed clock and a fixed actor/membership — see `apps/web/src/actions/sites/__tests__/createSite.test.ts` for the pattern (mock `getSession`, `getCompositionRoot`, and the transaction runner; assert on what gets passed to the transaction builder). Nothing here should touch a real Firestore instance.

Run it:

```bash
pnpm --filter @sitelog/web test
```

### `firestore.rules` changes — emulator tests required

Any change to `firestore.rules` needs a corresponding test run against the emulator, not just a read-through. Rules are the _only_ enforcement layer once client-side reads land (M2 dashboards), so an untested rule is a real gap, not a formality.

```bash
npx firebase-tools@14 emulators:exec --only firestore --project demo-sitelog \
  "pnpm --filter @sitelog/web test:rules"
```

This is exactly what CI's `rules-emulator` job runs (`.github/workflows/ci.yml`) — if it doesn't pass locally in this form, it won't pass in CI either. `emulators:exec` starts the emulator, runs the command, and tears it down regardless of exit code, so there's no leaked process to clean up manually.

## Commit conventions

[Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `test:`, `refactor:`, `docs:`, `chore:`), scoped where it helps (`feat(sites): ...`, `fix(rules): ...`). Group commits by feature, not by file — a server action, its tests, and the rule change it depends on land together in one coherent commit or a small stack, not scattered across unrelated diffs. Rebase-friendly history is preferred over a single squash-everything commit, so reviewers (and `git bisect`) can follow the red-green-refactor sequence.

## The core purity rule

`@sitelog/core` must never import `firebase`, `firebase-admin`, `next`, `react`, or anything from `apps/web` or `packages/firebase-adapter`. This isn't a style preference — it's what lets the same recurrence/policy/hash-chain code run unmodified in server actions today and in Cloud Functions or the browser later (see [docs/ARCHITECTURE.md](ARCHITECTURE.md) §2/§3, DIP).

It's lint-enforced, not just documented: `packages/core/eslint.config.mjs` has a `no-restricted-imports` rule blocking the `firebase*`, `next*`, `react*` and `@firebase/*` patterns. `pnpm --filter @sitelog/core lint` (and the root `pnpm lint`, which CI runs) will fail the build if this is violated — don't work around it with an eslint-disable comment; if core genuinely needs a capability from one of those packages, that's a sign the code belongs in `apps/web` or `packages/firebase-adapter` instead.

## Constraints that must never be violated

These map directly to PRD requirements and are load-bearing for the product's core promise ("the register never lies"). Any change that touches them needs explicit test coverage proving the constraint still holds, not just a passing build.

- **LOG-3 / LOG-6 — append-only, server-set timestamps.** There is no edit and no delete anywhere in the product, including for the Owner. Corrections happen only through amendment (a new entry referencing the original), never in place. Timestamps used in hashed audit content are `new Date()` captured server-side inside the trusted transaction context — never a client-supplied value, never `FieldValue.serverTimestamp()` directly (its value isn't resolved until commit, so it can't be part of the canonical JSON that gets hashed _before_ the write — see [docs/ARCHITECTURE.md](ARCHITECTURE.md) §6 for the full resolution).
- **AUD-4 — audit events are server-write-only, same transaction as the state change.** Clients can never write to an audit collection, under any role — this is enforced in `firestore.rules` unconditionally, not gated by permission. Every mutation writes its audit event inside the _same_ Firestore transaction as the state change it describes; if the audit write fails, the whole transaction aborts and nothing is committed. Don't write a state change and its audit event in two separate transactions or two separate calls, even if it looks harmless for a given change — this is the property that makes the hash chain trustworthy.

## Pull request expectations

- CI green: lint, typecheck, unit tests, rules-emulator tests, dependency audit — all four jobs, not a subset.
- No secrets in the diff. Check before pushing, especially for `.env.local` values accidentally pasted into a test fixture or a committed script.
- New server actions or rule changes come with the tests described above, in the same PR, not as a follow-up.
