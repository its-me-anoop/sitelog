'use server';

import { z } from 'zod';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { getMonthlyPriceId, getStripeClient, isStripeConfigured } from '@/lib/stripe';

const inputSchema = z.object({ orgId: z.string().min(1), siteId: z.string().min(1) });

export type StartCheckoutInput = z.infer<typeof inputSchema>;

/** Stripe rejects a `trial_end` that isn't comfortably in the future — this
 * is the safety margin ARCHITECTURE.md §9 alludes to ("remaining trial
 * passed as trial_end when > now + a safety margin"). A trial with less
 * than an hour left just starts billing immediately instead. */
const TRIAL_END_SAFETY_MARGIN_SECONDS = 60 * 60;

/**
 * BIL-1/BIL-2: creates (or reuses) the org's Stripe Customer, then a
 * Checkout Session (`mode: "subscription"`) for one site's monthly price.
 *
 * Gated by `role === "owner"` directly, not a `PermissionKey` — per
 * ARCHITECTURE.md §8, billing access is deliberately not one of the
 * editable permission keys so an Owner can never accidentally lock
 * themselves out of fixing billing (RBAC-3's irreducibility guarantee,
 * applied to billing specifically).
 */
export async function startCheckout(
  input: StartCheckoutInput,
): Promise<ActionResult<{ url: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Invalid request.');
  }

  if (!isStripeConfigured()) {
    return actionError(
      'stripe-not-configured',
      'Stripe is not configured for this environment yet.',
    );
  }

  const actor = await getSession();
  if (!actor) {
    return actionError('unauthenticated', 'Sign in to continue.');
  }

  const { memberships, organisations, sites, siteBilling } = getCompositionRoot();
  const membership = await memberships.getByUser(parsed.data.orgId, actor.uid);
  if (!membership) {
    return actionError('no-membership', "You're not a member of this organisation.");
  }
  if (membership.role !== 'owner') {
    return actionError('forbidden', 'Only the organisation owner can manage billing.');
  }

  const [org, site, billing] = await Promise.all([
    organisations.getById(parsed.data.orgId),
    sites.getById(parsed.data.orgId, parsed.data.siteId),
    siteBilling.getBilling(parsed.data.orgId, parsed.data.siteId),
  ]);
  if (!org || !site || !billing) {
    return actionError('not-found', 'That site no longer exists.');
  }
  if (site.retired) {
    return actionError('invalid-input', "Retired sites can't be subscribed.");
  }
  if (billing.stripeSubscriptionId) {
    return actionError('invalid-input', 'This site already has a subscription.');
  }

  const stripe = getStripeClient();

  // One Stripe Customer per Organisation (ARCHITECTURE.md §9) — create it
  // lazily on first checkout and store it on the org so every subsequent
  // site subscription and the billing portal reuse the same customer.
  let stripeCustomerId = org.stripeCustomerId;
  if (!stripeCustomerId) {
    const customer = await stripe.customers.create({ name: org.name, metadata: { orgId: org.id } });
    stripeCustomerId = customer.id;
    await organisations.save({ ...org, stripeCustomerId });
  }

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  const billingUrl = new URL(`/org/${parsed.data.orgId}/billing`, appUrl);

  // Honour the original 30-day no-card trial exactly once, by Stripe,
  // instead of re-implementing a second trial concept (ARCHITECTURE.md
  // §9's "starting to pay mid-trial"): pass the site's *original*
  // `trialEndsAt` as Stripe's `trial_end`, unless it's already too close to
  // now for Stripe to accept.
  const nowSeconds = Math.floor(Date.now() / 1000);
  const trialEndSeconds = Math.floor(billing.trialEndsAt.getTime() / 1000);
  const trialEnd =
    trialEndSeconds > nowSeconds + TRIAL_END_SAFETY_MARGIN_SECONDS ? trialEndSeconds : undefined;

  const session = await stripe.checkout.sessions.create({
    mode: 'subscription',
    customer: stripeCustomerId,
    line_items: [{ price: getMonthlyPriceId(), quantity: 1 }],
    metadata: { orgId: parsed.data.orgId, siteId: parsed.data.siteId },
    subscription_data: {
      metadata: { orgId: parsed.data.orgId, siteId: parsed.data.siteId },
      ...(trialEnd !== undefined ? { trial_end: trialEnd } : {}),
    },
    success_url: `${billingUrl.toString()}?checkout=success`,
    cancel_url: `${billingUrl.toString()}?checkout=cancelled`,
  });

  if (!session.url) {
    return actionError('unexpected', 'Stripe did not return a checkout URL. Try again.');
  }
  return actionOk({ url: session.url });
}
