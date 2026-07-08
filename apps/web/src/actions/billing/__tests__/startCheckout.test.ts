import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  fakeMembership,
  fakeSiteBilling,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';
import type { Organisation, Site } from '@sitelog/core';

const {
  getSessionMock,
  getCompositionRootMock,
  isStripeConfiguredMock,
  getStripeClientMock,
  getMonthlyPriceIdMock,
} = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  getCompositionRootMock: vi.fn(),
  isStripeConfiguredMock: vi.fn(() => true),
  getStripeClientMock: vi.fn(),
  getMonthlyPriceIdMock: vi.fn(() => 'price_123'),
}));

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('@/lib/stripe', () => ({
  isStripeConfigured: isStripeConfiguredMock,
  getStripeClient: getStripeClientMock,
  getMonthlyPriceId: getMonthlyPriceIdMock,
}));

const { startCheckout } = await import('@/actions/billing/startCheckout');

const orgId = 'org-1';
const siteId = 'site-1';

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

function site(overrides?: Partial<Site>): Site {
  return {
    id: siteId,
    orgId,
    name: 'Pembroke Surgery',
    address: { line1: '1 High St', city: 'London', postcode: 'E1 1AA', country: 'UK' },
    timezone: 'Europe/London',
    workingDays: [1, 2, 3, 4, 5],
    bankHolidayRegion: 'england-and-wales',
    bankHolidayOverrides: [],
    closures: [],
    retired: false,
    retiredAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    createdBy: 'owner-1',
    ...overrides,
  };
}

describe('startCheckout', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isStripeConfiguredMock.mockReturnValue(true);
    getStripeClientMock.mockReturnValue({
      customers: { create: vi.fn(async () => ({ id: 'cus_new' })) },
      checkout: {
        sessions: { create: vi.fn(async () => ({ url: 'https://checkout.stripe.com/session' })) },
      },
    });
  });

  it('denies a manager — billing is Owner-only, not a PermissionKey (ARCHITECTURE.md §8/BIL-2)', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'mgr-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/mgr-1`]: fakeMembership({ orgId, userId: 'mgr-1', role: 'manager' }),
        },
        organisationsById: { [orgId]: org() },
        sitesByKey: { [`${orgId}/${siteId}`]: site() },
        siteBillingByKey: { [`${orgId}/${siteId}`]: fakeSiteBilling() },
      }),
    );

    const result = await startCheckout({ orgId, siteId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
  });

  it('denies an unauthenticated caller', async () => {
    getSessionMock.mockResolvedValue(null);
    getCompositionRootMock.mockReturnValue(makeFakeCompositionRoot());

    const result = await startCheckout({ orgId, siteId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'unauthenticated', message: expect.any(String) },
    });
  });

  it('lets the Owner past the authorization gate and creates a checkout session', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'owner-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/owner-1`]: fakeMembership({ orgId, userId: 'owner-1', role: 'owner' }),
        },
        organisationsById: { [orgId]: org() },
        sitesByKey: { [`${orgId}/${siteId}`]: site() },
        siteBillingByKey: { [`${orgId}/${siteId}`]: fakeSiteBilling() },
      }),
    );

    const result = await startCheckout({ orgId, siteId });

    expect(result).toEqual({ ok: true, data: { url: 'https://checkout.stripe.com/session' } });
  });
});
