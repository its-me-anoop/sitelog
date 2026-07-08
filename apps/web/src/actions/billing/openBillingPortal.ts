'use server';

import { z } from 'zod';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { getStripeClient, isStripeConfigured } from '@/lib/stripe';

const inputSchema = z.object({ orgId: z.string().min(1) });

export type OpenBillingPortalInput = z.infer<typeof inputSchema>;

/**
 * BIL-2: Owner-only Stripe customer portal, gated by `role === "owner"`
 * directly for the same reason as `startCheckout.ts` (ARCHITECTURE.md §8).
 * Requires the org to already have a Stripe Customer (i.e. at least one
 * site has started checkout) — a brand-new org with nothing subscribed yet
 * has nothing to manage.
 */
export async function openBillingPortal(
  input: OpenBillingPortalInput,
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

  const { memberships, organisations } = getCompositionRoot();
  const membership = await memberships.getByUser(parsed.data.orgId, actor.uid);
  if (!membership) {
    return actionError('no-membership', "You're not a member of this organisation.");
  }
  if (membership.role !== 'owner') {
    return actionError('forbidden', 'Only the organisation owner can manage billing.');
  }

  const org = await organisations.getById(parsed.data.orgId);
  if (!org) {
    return actionError('not-found', 'That organisation no longer exists.');
  }
  if (!org.stripeCustomerId) {
    return actionError(
      'invalid-input',
      "Subscribe to a site first — there's no billing account to manage yet.",
    );
  }

  const stripe = getStripeClient();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  const returnUrl = new URL(`/org/${parsed.data.orgId}/billing`, appUrl).toString();

  const session = await stripe.billingPortal.sessions.create({
    customer: org.stripeCustomerId,
    return_url: returnUrl,
  });

  return actionOk({ url: session.url });
}
