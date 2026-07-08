import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  fakeMembership,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';
import type { Organisation } from '@sitelog/core';

const { getSessionMock, getCompositionRootMock, isStripeConfiguredMock, getStripeClientMock } =
  vi.hoisted(() => ({
    getSessionMock: vi.fn(),
    getCompositionRootMock: vi.fn(),
    isStripeConfiguredMock: vi.fn(() => true),
    getStripeClientMock: vi.fn(),
  }));

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('@/lib/stripe', () => ({
  isStripeConfigured: isStripeConfiguredMock,
  getStripeClient: getStripeClientMock,
}));

const { openBillingPortal } = await import('@/actions/billing/openBillingPortal');

const orgId = 'org-1';

function org(overrides?: Partial<Organisation>): Organisation {
  return {
    id: orgId,
    name: 'Pembroke Group',
    billingContactUserId: 'owner-1',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    createdBy: 'owner-1',
    stripeCustomerId: 'cus_123',
    ...overrides,
  };
}

describe('openBillingPortal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isStripeConfiguredMock.mockReturnValue(true);
    getStripeClientMock.mockReturnValue({
      billingPortal: {
        sessions: { create: vi.fn(async () => ({ url: 'https://billing.stripe.com/session' })) },
      },
    });
  });

  it('denies a staff member — billing management is Owner-only (BIL-2)', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'staff-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/staff-1`]: fakeMembership({ orgId, userId: 'staff-1', role: 'staff' }),
        },
        organisationsById: { [orgId]: org() },
      }),
    );

    const result = await openBillingPortal({ orgId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
  });

  it('denies a non-member', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'outsider-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({ organisationsById: { [orgId]: org() } }),
    );

    const result = await openBillingPortal({ orgId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'no-membership', message: expect.any(String) },
    });
  });

  it('lets the Owner past the authorization gate and opens a portal session', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'owner-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/owner-1`]: fakeMembership({ orgId, userId: 'owner-1', role: 'owner' }),
        },
        organisationsById: { [orgId]: org() },
      }),
    );

    const result = await openBillingPortal({ orgId });

    expect(result).toEqual({ ok: true, data: { url: 'https://billing.stripe.com/session' } });
  });
});
