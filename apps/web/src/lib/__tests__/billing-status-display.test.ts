import { describe, expect, it } from 'vitest';
import {
  billingStatusBadgeVariant,
  billingStatusLabel,
  daysRemaining,
} from '../billing-status-display';

describe('billingStatusLabel', () => {
  it('labels every BillingStatus with distinct, human-readable copy', () => {
    expect(billingStatusLabel('trialing')).toBe('Trialing');
    expect(billingStatusLabel('active')).toBe('Active');
    expect(billingStatusLabel('trial_expired')).toContain('read-only');
    expect(billingStatusLabel('past_due')).toContain('read-only');
    expect(billingStatusLabel('canceled')).toContain('read-only');
  });
});

describe('billingStatusBadgeVariant', () => {
  it('uses secondary for active, outline for trialing, destructive for every read-only status', () => {
    expect(billingStatusBadgeVariant('active')).toBe('secondary');
    expect(billingStatusBadgeVariant('trialing')).toBe('outline');
    expect(billingStatusBadgeVariant('trial_expired')).toBe('destructive');
    expect(billingStatusBadgeVariant('past_due')).toBe('destructive');
    expect(billingStatusBadgeVariant('canceled')).toBe('destructive');
  });
});

describe('daysRemaining', () => {
  it('rounds up partial days so the last day still reads as 1, not 0', () => {
    const now = new Date('2026-07-08T09:00:00.000Z').getTime();
    const trialEndsAt = new Date('2026-07-09T00:00:00.000Z').getTime();
    expect(daysRemaining(trialEndsAt, now)).toBe(1);
  });

  it('returns 0 once trialEndsAt has passed, never negative', () => {
    const now = new Date('2026-08-01T00:00:00.000Z').getTime();
    const trialEndsAt = new Date('2026-07-01T00:00:00.000Z').getTime();
    expect(daysRemaining(trialEndsAt, now)).toBe(0);
  });

  it('returns the full 30 at the moment a trial starts', () => {
    const now = new Date('2026-07-08T09:00:00.000Z').getTime();
    const trialEndsAt = now + 30 * 24 * 60 * 60 * 1000;
    expect(daysRemaining(trialEndsAt, now)).toBe(30);
  });
});
