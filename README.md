# SiteLog

**Live:** https://sitelog-eight.vercel.app (production, Stripe test mode; Firebase project `my-shop-cdeac`, Firestore in europe-west2)

SiteLog is a desktop-first web application that replaces the paper compliance logbooks kept by GP surgeries, dental practices, care homes and pharmacies. Sites record recurring statutory checks — Legionella temperatures, fire alarm tests, fridge temperatures, extinguisher inspections — against defined schedules, with enforced corrective actions for out-of-range results and a tamper-evident, append-only audit history. When an inspector asks for evidence, a manager exports a complete audit pack in one action.

Four product principles drive every design decision (see [docs/PRD.md](docs/PRD.md) §1):

1. **The register never lies.** Entries are append-only, timestamps are server-set, backdating is impossible.
2. **Ten seconds to log, one click to prove.**
3. **No patient data, ever.** A hard design constraint, not a policy.
4. **Built for the once-a-month user.** Re-engagement (monthly previews, magic links) matters as much as the core flows.

## Status: Milestone 1 ("Register")

M1 is scoped to the register itself, not yet the checking workflow. Shipped:

- Landing page
- Sign-up and sign-in: email/password with verification, and passwordless magic link
- Organisation and site management (multi-site, soft-delete/retire)
- Per-site Stripe subscription with a 30-day no-card trial; trial expiry collapses the site to read-only
- RBAC: four roles (Owner, Manager, Staff, Auditor), a granular permission-key policy enforced identically in server actions and Firestore rules
- Append-only, hash-chained audit log scaffold (`auth.login`, `site.created`, `site.retired`, `permission.changed`, `user.invited`, and related events)

Not in M1 — checks, RRULE schedules, logging, amendments, corrective actions, the scheduler, alerts/notifications, the dashboard, audit pack PDFs and guest links all land in later milestones per [docs/PRD.md](docs/PRD.md) §10. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for what M1 explicitly does and does not design.

## Architecture overview

```
sitelog/
├── apps/web/                  # Next.js 16 App Router, TypeScript strict
│   ├── src/app/                 # routes: landing, (auth)/*, org/[orgId]/*
│   ├── src/actions/             # server actions = application/use-case layer
│   └── src/lib/                 # session, authorize(), composition root
├── packages/core/              # @sitelog/core — zero Firebase/Next/React imports
│   └── src/{domain,policy,audit,ports}/
├── packages/firebase-adapter/  # @sitelog/firebase-adapter — implements core's ports
│   └── src/
└── docs/                       # PRD, architecture, plan
```

`@sitelog/core` is a pure TypeScript package: the permission policy, the hash-chain construction and verification, and (from later milestones) the recurrence engine. It has zero Firebase, Next.js or React imports — enforced by lint (`no-restricted-imports`, see `packages/core/eslint.config.mjs`) — so the same code runs unmodified in server actions today and in Cloud Functions or the browser later.

Every mutation follows the same write path: a server action verifies the session cookie, calls `authorize()` (which loads the actor's role and calls core's `can()` policy function), then — if allowed — runs a single Firestore transaction that applies the change **and** appends the audit event together. If the audit write fails, the whole transaction rolls back; there is no code path that mutates state without recording why. Clients never write to Firestore directly.

Full design, data model, ADRs and rejected alternatives: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). Product requirements: [docs/PRD.md](docs/PRD.md). Contribution workflow and testing expectations: [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md).

## Getting started

Prerequisites:

- Node 24 (pinned in CI; see `.github/workflows/ci.yml`)
- pnpm via Corepack (`corepack enable`) — the version is pinned in the root `package.json`'s `packageManager` field, so no separate install step is needed
- Java 21 — only required to run the Firestore emulator locally (`firebase emulators:start` / rules tests)

```bash
pnpm install
pnpm dev            # starts apps/web on http://localhost:3000
pnpm test           # runs every package's unit tests
pnpm typecheck       # tsc --noEmit across the workspace
pnpm lint            # eslint across the workspace
```

`pnpm dev` will render a "Firebase not configured" panel until you complete the Firebase setup below — this is expected on a first checkout.

## Firebase setup (required before first run)

No Firebase project exists for this repo yet. You need to create one.

1. **Create a project** at [console.firebase.google.com](https://console.firebase.google.com). When prompted for a Firestore/Storage region, choose **europe-west2** (London).

   > **Warning:** the region is set once, at creation, and cannot be changed afterwards. Get this right the first time — see NFR-6 in [docs/PRD.md](docs/PRD.md).

2. **Enable Authentication providers**: Authentication → Sign-in method → enable **Email/Password** and **Email link (passwordless sign-in)**.
3. **Enable Firestore**: Firestore Database → Create database → **Native mode**, region **europe-west2**.
4. **Enable Cloud Storage**: Storage → Get started → same project, same region.
5. **Download the web app config**: Project settings → General → Your apps → add a Web app → copy the config values into `apps/web/.env.local` (copy from `apps/web/.env.example` first) as the `NEXT_PUBLIC_FIREBASE_*` variables.
6. **Generate a service account key**: Project settings → Service accounts → Generate new private key. Either:
   - paste the full JSON as a single line into `FIREBASE_SERVICE_ACCOUNT` in `.env.local`, or
   - save the file locally and point `GOOGLE_APPLICATION_CREDENTIALS` at its absolute path.

   Set one or the other, not both.

7. **Point the CLI at your project**: `cp .firebaserc.example .firebaserc` and replace `YOUR_FIREBASE_PROJECT_ID` with your real project ID. `.firebaserc` is gitignored — every developer sets their own.
8. **Deploy security rules**: `firebase deploy --only firestore` (from the repo root — `firebase.json` and `firestore.rules` live there, not under a `firebase/` subdirectory).

### Local emulator workflow

For local development without touching the real project:

```bash
firebase emulators:start
```

This starts Auth on `9099`, Firestore on `8080`, and the Emulator UI on `4000` (ports fixed in `firebase.json` at the repo root). Set `FIRESTORE_EMULATOR_HOST=localhost:8080` and `FIREBASE_AUTH_EMULATOR_HOST=localhost:9099` in `.env.local` (both commented out by default in `.env.example`) to point the app at the emulator instead of the live project.

## Stripe setup

Use Stripe **test mode** for all local and CI work.

1. In the Stripe dashboard (test mode), create a recurring price: **£39/month**.
2. Set in `.env.local`:
   - `STRIPE_SECRET_KEY` — your test secret key
   - `STRIPE_WEBHOOK_SECRET` — from step 3 below
   - `STRIPE_PRICE_ID_MONTHLY` — the price ID from step 1
3. For local webhook testing, forward events with the Stripe CLI:

   ```bash
   stripe listen --forward-to localhost:3000/api/stripe/webhook
   ```

   Copy the `whsec_...` value it prints into `STRIPE_WEBHOOK_SECRET`.

Trials in M1 work with **no card on file** — a site is created `trialing` with no Stripe object at all. The webhook handler exists and is unit-tested but is belt-and-braces in M1: trial expiry is enforced as a read-time check (`resolveEffectiveBillingStatus` in `packages/core/src/domain/site-billing.ts`), not a webhook-driven state transition, since M1 has no deployed webhook URL to test end-to-end against. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) §9.

## Vercel deployment

```bash
vercel link
```

Run from the repo root; when prompted for the project's root directory, set it to `apps/web`.

- Add every variable from `apps/web/.env.example` to the Vercel dashboard (Project → Settings → Environment Variables) for each environment you use. Never commit real values — see the security note below.
- Functions are pinned to the `lhr1` (London) region via `vercel.json` at the repo root, to keep Admin SDK round trips to `europe-west2` low-latency.
- Once the Vercel project is connected to the GitHub repo: every pull request gets a preview deployment, and pushes to `main` deploy to production.

## Environment variables

All variables are documented with setup context in `apps/web/.env.example`. Copy it to `apps/web/.env.local` and fill in real values.

| Variable                                   | Purpose                                                                                                          |
| ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_FIREBASE_API_KEY`             | Firebase client SDK config (browser-safe)                                                                        |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`         | Firebase client SDK config (browser-safe)                                                                        |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID`          | Firebase client SDK config (browser-safe)                                                                        |
| `NEXT_PUBLIC_FIREBASE_APP_ID`              | Firebase client SDK config (browser-safe)                                                                        |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Firebase client SDK config (browser-safe)                                                                        |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET`      | Firebase client SDK config (browser-safe)                                                                        |
| `FIREBASE_SERVICE_ACCOUNT`                 | Admin SDK credentials as a single-line JSON blob (server-only) — alternative to `GOOGLE_APPLICATION_CREDENTIALS` |
| `GOOGLE_APPLICATION_CREDENTIALS`           | Absolute path to a service-account JSON file (server-only, local convenience)                                    |
| `FIRESTORE_EMULATOR_HOST`                  | Set to `localhost:8080` to target the local Firestore emulator instead of production                             |
| `FIREBASE_AUTH_EMULATOR_HOST`              | Set to `localhost:9099` to target the local Auth emulator instead of production                                  |
| `STRIPE_SECRET_KEY`                        | Stripe API secret key (test mode locally)                                                                        |
| `STRIPE_WEBHOOK_SECRET`                    | Verifies incoming Stripe webhook signatures                                                                      |
| `STRIPE_PRICE_ID_MONTHLY`                  | The £39/month recurring price ID used at checkout                                                                |
| `NEXT_PUBLIC_APP_URL`                      | Base URL used to build absolute links (magic-link redirects, invite emails)                                      |

**Security:** secrets live only in `.env.local` (gitignored), Vercel's environment variable store, or a secrets manager for production — never in a committed file. `.gitignore` enforces this (`.env*` is ignored except `.env.example`); the audit trail for what's committed is the repo's own history.

## Scripts

| Script                              | Does                                                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                          | Runs `apps/web` in development mode                                                                               |
| `pnpm build`                        | Builds every package (`pnpm -r build`)                                                                            |
| `pnpm test`                         | Runs unit tests in every package                                                                                  |
| `pnpm test:rules`                   | Runs Firestore rules tests for `apps/web` (needs the emulator — see [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md)) |
| `pnpm typecheck`                    | `tsc --noEmit` across the workspace                                                                               |
| `pnpm lint`                         | ESLint across the workspace                                                                                       |
| `pnpm format` / `pnpm format:check` | Prettier write / check                                                                                            |

## CI

Four jobs run on every push to `main` and every pull request (`.github/workflows/ci.yml`):

1. **Lint, typecheck, format** — `pnpm -r lint`, `pnpm -r typecheck`, `pnpm format:check`.
2. **Unit tests** — `pnpm -r test` across all packages.
3. **Firestore rules (emulator)** — `firebase-tools@14 emulators:exec --only firestore` against a `demo-sitelog` project, running `apps/web`'s `test:rules` script.
4. **Dependency audit** — `pnpm audit --prod --audit-level=high`.
