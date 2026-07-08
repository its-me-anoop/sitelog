import 'server-only';
import Stripe from 'stripe';

/**
 * Pinned to the API version this SDK version (`stripe@22.3.0`) compiles its
 * types against (`node_modules/stripe/cjs/apiVersion.d.ts`) — NFR-5's
 * "pin dependencies deliberately" spirit applied to a third-party API
 * version, not just the npm package version. Bump both together.
 */
const STRIPE_API_VERSION = '2026-06-24.dahlia' as const;

export class StripeNotConfiguredError extends Error {
  constructor() {
    super(
      'Stripe is not configured. Set STRIPE_SECRET_KEY and STRIPE_PRICE_ID_MONTHLY ' +
        '(and STRIPE_WEBHOOK_SECRET for the webhook route). See apps/web/.env.example.',
    );
  }
}

/**
 * Whether enough Stripe config exists to run Checkout / the billing portal.
 * Mirrors `lib/firebase-status.ts`'s pattern: apps/web must build and every
 * non-billing flow must keep working with zero Stripe env vars set (task
 * requirement) — the billing page and actions consult this rather than
 * letting a missing env var throw mid-request.
 */
export function isStripeConfigured(): boolean {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID_MONTHLY);
}

/** The webhook route additionally needs the signing secret; checked
 * separately since Checkout/portal can work without it. */
export function isStripeWebhookConfigured(): boolean {
  return Boolean(process.env.STRIPE_WEBHOOK_SECRET);
}

let client: Stripe | undefined;

/** Lazily constructed singleton, mirroring `admin-app.ts`'s "never at
 * module-import time" rule — constructing `new Stripe(...)` eagerly at
 * import time would throw for every request in an unconfigured
 * environment, including ones that never touch billing. */
export function getStripeClient(): Stripe {
  if (client) {
    return client;
  }
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new StripeNotConfiguredError();
  }
  client = new Stripe(secretKey, { apiVersion: STRIPE_API_VERSION });
  return client;
}

export function getMonthlyPriceId(): string {
  const priceId = process.env.STRIPE_PRICE_ID_MONTHLY;
  if (!priceId) {
    throw new StripeNotConfiguredError();
  }
  return priceId;
}

export function getWebhookSecret(): string {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    throw new StripeNotConfiguredError();
  }
  return secret;
}
