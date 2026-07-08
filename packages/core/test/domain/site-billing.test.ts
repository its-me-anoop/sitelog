import { describe, expect, it } from 'vitest';
import { resolveEffectiveBillingStatus, type SiteBilling } from '../../src/domain/site-billing.js';

const baseBilling: SiteBilling = {
  stripeCustomerId: null,
  stripeSubscriptionId: null,
  status: 'trialing',
  trialEndsAt: new Date('2026-08-01T00:00:00.000Z'),
  currentPeriodEnd: null,
};

describe('resolveEffectiveBillingStatus', () => {
  it('keeps "trialing" when now is before trialEndsAt', () => {
    const now = new Date('2026-07-15T00:00:00.000Z');
    expect(resolveEffectiveBillingStatus(baseBilling, now)).toBe('trialing');
  });

  it('collapses "trialing" to "trial_expired" once trialEndsAt has passed and no subscription exists (ARCHITECTURE.md §9)', () => {
    const now = new Date('2026-08-02T00:00:00.000Z');
    expect(resolveEffectiveBillingStatus(baseBilling, now)).toBe('trial_expired');
  });

  it('collapses to "trial_expired" at the exact instant trialEndsAt elapses (inclusive boundary)', () => {
    expect(resolveEffectiveBillingStatus(baseBilling, baseBilling.trialEndsAt)).toBe(
      'trial_expired',
    );
  });

  it('does not collapse "trialing" if a subscription already exists (mid-trial checkout, ARCHITECTURE.md §9)', () => {
    const now = new Date('2026-08-02T00:00:00.000Z');
    const billing: SiteBilling = { ...baseBilling, stripeSubscriptionId: 'sub_123' };
    expect(resolveEffectiveBillingStatus(billing, now)).toBe('trialing');
  });

  it('passes through "active" unchanged regardless of trialEndsAt', () => {
    const billing: SiteBilling = {
      ...baseBilling,
      status: 'active',
      stripeSubscriptionId: 'sub_123',
    };
    expect(resolveEffectiveBillingStatus(billing, new Date('2030-01-01T00:00:00.000Z'))).toBe(
      'active',
    );
  });

  it('passes through "past_due" unchanged', () => {
    const billing: SiteBilling = {
      ...baseBilling,
      status: 'past_due',
      stripeSubscriptionId: 'sub_123',
    };
    expect(resolveEffectiveBillingStatus(billing, new Date())).toBe('past_due');
  });

  it('passes through "canceled" unchanged', () => {
    const billing: SiteBilling = {
      ...baseBilling,
      status: 'canceled',
      stripeSubscriptionId: 'sub_123',
    };
    expect(resolveEffectiveBillingStatus(billing, new Date())).toBe('canceled');
  });
});
