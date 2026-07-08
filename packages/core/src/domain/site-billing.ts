import type { BillingStatus } from '../policy/permissions.js';

/**
 * A site's billing state (ARCHITECTURE.md §4/§9). Deliberately a separate
 * type from `Site` rather than a field on it (SRP, mirroring ADR-3's
 * rationale for keeping the audit sequence counter off the site document):
 * billing is mutated by a different actor (Stripe webhooks, the checkout
 * action) on a different cadence than site metadata edits, and keeping it
 * separate means a `SiteBillingRepository` consumer (billing pages,
 * `authorize()`) never needs to load or reason about the rest of the site.
 */
export interface SiteBilling {
  stripeCustomerId: string | null;
  stripeSubscriptionId: string | null;
  status: BillingStatus;
  trialEndsAt: Date;
  currentPeriodEnd: Date | null;
}

/**
 * BIL-1's read-time trial expiry check (ARCHITECTURE.md §9): a site created
 * `trialing` with no deployed webhook-driven status change is, from
 * `can()`'s point of view, still `trialing` in Firestore forever unless
 * something reads the clock. This function is that read: if the stored
 * status is still `"trialing"` but `trialEndsAt` has passed and no
 * subscription was ever attached, the *effective* status collapses to
 * `"trial_expired"` — which `can()` (packages/core/src/policy/permissions.ts)
 * then treats as read-only, regardless of role.
 *
 * Every other stored status (`active`, `past_due`, `canceled`, and
 * `trialing` with a subscription already attached — see ARCHITECTURE.md
 * §9's "starting to pay mid-trial") passes through unchanged: those
 * transitions are driven by the Stripe webhook, not the clock.
 */
export function resolveEffectiveBillingStatus(billing: SiteBilling, now: Date): BillingStatus {
  const trialHasEnded = now.getTime() >= billing.trialEndsAt.getTime();
  if (billing.status === 'trialing' && trialHasEnded && billing.stripeSubscriptionId === null) {
    return 'trial_expired';
  }
  return billing.status;
}
