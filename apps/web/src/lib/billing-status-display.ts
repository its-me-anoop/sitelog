import type { BillingStatus } from '@sitelog/core';

/**
 * Presentation-only mapping from `BillingStatus` to copy and badge styling
 * for the billing page (BIL-1/BIL-2). Deliberately has no server-only
 * import — used from a client component (`billing-table.tsx`) as well as
 * the server-rendered page.
 */
export function billingStatusLabel(status: BillingStatus): string {
  switch (status) {
    case 'trialing':
      return 'Trialing';
    case 'active':
      return 'Active';
    case 'trial_expired':
      return 'Trial expired — read-only';
    case 'past_due':
      return 'Past due — read-only';
    case 'canceled':
      return 'Canceled — read-only';
  }
}

export function billingStatusBadgeVariant(
  status: BillingStatus,
): 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'active':
      return 'secondary';
    case 'trialing':
      return 'outline';
    case 'trial_expired':
    case 'past_due':
    case 'canceled':
      return 'destructive';
  }
}

/** Whole days remaining until `trialEndsAtMs`, floored at 0 — never
 * negative in the UI even if the read-time check hasn't run yet this
 * request. */
export function daysRemaining(trialEndsAtMs: number, nowMs: number): number {
  return Math.max(0, Math.ceil((trialEndsAtMs - nowMs) / (24 * 60 * 60 * 1000)));
}
