import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import type { BillingStatus, SiteBilling, SiteBillingRepository } from '@sitelog/core';
import { getCompositionRoot } from '@/lib/composition-root';
import {
  getStripeClient,
  getWebhookSecret,
  isStripeConfigured,
  isStripeWebhookConfigured,
} from '@/lib/stripe';

/**
 * Stripe webhook (ARCHITECTURE.md §9): belt-and-braces on top of the
 * read-time trial check in `lib/authorize.ts`. M1 has no deployed URL for
 * Stripe to actually call (docs/plan/milestone-1.md, risk #1) — this route
 * exists, is unit-testable, and will be pointed at from the Stripe
 * dashboard once a URL exists, but the product's trial-expiry enforcement
 * does not depend on it ever firing. Its job is to keep `site.billing` in
 * sync with Stripe's own record faster than the lazy read-time check would
 * otherwise notice (e.g. a cancellation shows up immediately, not just the
 * next time someone hits an authorize() call for that site).
 *
 * Idempotency: every handler below performs a full overwrite of
 * `site.billing`'s Stripe-derived fields, keyed off the event's own
 * `orgId`/`siteId` metadata (not an increment or append) — replaying the
 * same event, or receiving events out of order for the same subscription,
 * converges on the same final state rather than double-applying anything.
 */
export async function POST(request: Request): Promise<NextResponse> {
  if (!isStripeConfigured() || !isStripeWebhookConfigured()) {
    // Env-gated per the task requirement: an environment with no Stripe
    // config must not crash on a stray webhook delivery. 200, not an
    // error — there is nothing actionable for an operator to do about a
    // webhook arriving at an intentionally unconfigured environment.
    return NextResponse.json({ received: false, reason: 'stripe-not-configured' }, { status: 200 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) {
    return NextResponse.json({ error: 'missing stripe-signature header' }, { status: 400 });
  }

  const rawBody = await request.text();
  const stripe = getStripeClient();

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(rawBody, signature, getWebhookSecret());
  } catch (error) {
    return NextResponse.json(
      { error: `invalid signature: ${(error as Error).message}` },
      { status: 400 },
    );
  }

  const { siteBilling } = getCompositionRoot();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      await syncSiteBilling(siteBilling, session.metadata, {
        stripeCustomerId: customerId(session.customer),
        stripeSubscriptionId: subscriptionId(session.subscription),
        status: 'active',
        currentPeriodEnd: null,
      });
      break;
    }
    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSiteBilling(siteBilling, subscription.metadata, {
        stripeCustomerId: customerId(subscription.customer),
        stripeSubscriptionId: subscription.id,
        status: mapSubscriptionStatus(subscription.status),
        currentPeriodEnd: currentPeriodEnd(subscription),
      });
      break;
    }
    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      await syncSiteBilling(siteBilling, subscription.metadata, {
        stripeCustomerId: customerId(subscription.customer),
        stripeSubscriptionId: subscription.id,
        status: 'canceled',
        currentPeriodEnd: currentPeriodEnd(subscription),
      });
      break;
    }
    default:
      // Every other event type is intentionally ignored, not an error —
      // this route only cares about the three transitions BIL-1/BIL-2
      // actually surface in the product.
      break;
  }

  return NextResponse.json({ received: true });
}

type BillingPatch = Pick<
  SiteBilling,
  'stripeCustomerId' | 'stripeSubscriptionId' | 'status' | 'currentPeriodEnd'
>;

/**
 * Applies a Stripe-derived patch to the site named by the event's own
 * `orgId`/`siteId` metadata (set by `actions/billing/startCheckout.ts` on
 * both the Checkout Session and the Subscription it creates). `trialEndsAt`
 * is never touched here — it is the original 30-day promise set at site
 * creation and is Stripe's own concern via `trial_end`, not something a
 * webhook should overwrite.
 */
async function syncSiteBilling(
  repo: SiteBillingRepository,
  metadata: Stripe.Metadata | null | undefined,
  patch: BillingPatch,
): Promise<void> {
  const orgId = metadata?.orgId;
  const siteId = metadata?.siteId;
  if (!orgId || !siteId) {
    // Defensive: an event without this metadata did not originate from
    // this app's Checkout flow (e.g. a differently-configured Stripe
    // account sharing the same webhook secret by mistake) — ignore rather
    // than throw, so one unrelated event can't fail the whole delivery.
    return;
  }

  const existing = await repo.getBilling(orgId, siteId);
  if (!existing) {
    return;
  }

  const next: SiteBilling = {
    stripeCustomerId: patch.stripeCustomerId ?? existing.stripeCustomerId,
    stripeSubscriptionId: patch.stripeSubscriptionId ?? existing.stripeSubscriptionId,
    status: patch.status,
    trialEndsAt: existing.trialEndsAt,
    currentPeriodEnd: patch.currentPeriodEnd ?? existing.currentPeriodEnd,
  };
  await repo.updateBilling(orgId, siteId, next);
}

function customerId(
  customer: string | Stripe.Customer | Stripe.DeletedCustomer | null,
): string | null {
  if (!customer) {
    return null;
  }
  return typeof customer === 'string' ? customer : customer.id;
}

function subscriptionId(subscription: string | Stripe.Subscription | null): string | null {
  if (!subscription) {
    return null;
  }
  return typeof subscription === 'string' ? subscription : subscription.id;
}

function currentPeriodEnd(subscription: Stripe.Subscription): Date | null {
  const item = subscription.items.data[0];
  return item ? new Date(item.current_period_end * 1000) : null;
}

/** Maps Stripe's subscription lifecycle onto our `BillingStatus` union
 * (ARCHITECTURE.md §4). `trialing`/`active` both collapse to `"active"`
 * because once a Subscription object exists we're out of the no-card
 * trial model entirely (ARCHITECTURE.md §9) — Stripe's own `trial_end`,
 * not our `trial_expired`, governs any remaining trial period. */
function mapSubscriptionStatus(status: Stripe.Subscription.Status): BillingStatus {
  switch (status) {
    case 'trialing':
    case 'active':
      return 'active';
    case 'past_due':
    case 'unpaid':
    case 'incomplete_expired':
      return 'past_due';
    case 'canceled':
      return 'canceled';
    case 'incomplete':
    case 'paused':
    default:
      return 'past_due';
  }
}
