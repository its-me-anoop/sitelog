import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  fakeMembership,
  fakeSiteBilling,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';

const {
  getSessionMock,
  getCompositionRootMock,
  revalidatePathMock,
  runSiteAuditedTransactionMock,
} = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  getCompositionRootMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  runSiteAuditedTransactionMock: vi.fn(),
}));

const existingSiteFirestoreData = {
  id: 'site-1',
  orgId: 'org-1',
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
  billing: {
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    status: 'active',
    trialEndsAt: new Date('2099-01-01T00:00:00.000Z'),
    currentPeriodEnd: null,
  },
};

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@sitelog/firebase-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sitelog/firebase-adapter')>();
  const fakeRef = {
    get: vi.fn(async () => ({ exists: true, data: () => existingSiteFirestoreData })),
  };
  return {
    ...actual,
    runSiteAuditedTransaction: runSiteAuditedTransactionMock,
    siteDoc: vi.fn(() => fakeRef),
    siteToFirestore: vi.fn((site: unknown) => site),
    siteFromFirestore: vi.fn((doc: unknown) => doc),
  };
});

const { retireSite } = await import('@/actions/sites/retireSite');

const orgId = 'org-1';
const siteId = 'site-1';

describe('retireSite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runSiteAuditedTransactionMock.mockImplementation(async (_deps, _orgId, _siteId, build) => {
      return build(
        {
          set: vi.fn(),
          get: vi.fn(async () => ({ exists: true, data: () => existingSiteFirestoreData })),
        } as never,
        { lastSeq: 1, lastHash: 'abc' },
        new Date(),
      );
    });
  });

  it('denies an auditor, who lacks sites.manage', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'aud-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/aud-1`]: fakeMembership({ orgId, userId: 'aud-1', role: 'auditor' }),
        },
        siteBillingByKey: { [`${orgId}/${siteId}`]: fakeSiteBilling() },
      }),
    );

    const result = await retireSite({ orgId, siteId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runSiteAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('denies retiring a site whose trial has expired (read-only collapse, BIL-1) even for the Owner', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'owner-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/owner-1`]: fakeMembership({ orgId, userId: 'owner-1', role: 'owner' }),
        },
        siteBillingByKey: {
          [`${orgId}/${siteId}`]: fakeSiteBilling({
            status: 'trialing',
            trialEndsAt: new Date('2020-01-01T00:00:00.000Z'),
            stripeSubscriptionId: null,
          }),
        },
      }),
    );

    const result = await retireSite({ orgId, siteId });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runSiteAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('lets a manager with an active-billing site past the authorization gate', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'mgr-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/mgr-1`]: fakeMembership({ orgId, userId: 'mgr-1', role: 'manager' }),
        },
        siteBillingByKey: { [`${orgId}/${siteId}`]: fakeSiteBilling() },
      }),
    );

    const result = await retireSite({ orgId, siteId });

    expect(result.ok).toBe(true);
    expect(runSiteAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });
});
