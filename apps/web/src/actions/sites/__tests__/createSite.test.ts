import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  fakeMembership,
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

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@sitelog/firebase-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sitelog/firebase-adapter')>();
  return {
    ...actual,
    runSiteAuditedTransaction: runSiteAuditedTransactionMock,
    siteDoc: vi.fn(() => ({ id: 'fake-ref' })),
    siteToFirestore: vi.fn((site: unknown) => site),
  };
});

// Imported after the mocks above are registered (vi.mock is hoisted, but
// the dynamic import keeps the intent explicit).
const { createSite } = await import('@/actions/sites/createSite');

const orgId = 'org-1';

function validInput(overrides?: Partial<Parameters<typeof createSite>[0]>) {
  return {
    orgId,
    name: 'Pembroke Surgery',
    address: { line1: '1 High St', city: 'London', postcode: 'E1 1AA', country: 'UK' },
    timezone: 'Europe/London',
    workingDays: [1, 2, 3, 4, 5],
    bankHolidayRegion: 'england-and-wales' as const,
    ...overrides,
  };
}

describe('createSite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runSiteAuditedTransactionMock.mockImplementation(async (_deps, _orgId, _siteId, build) => {
      return build(
        { set: vi.fn(), get: vi.fn() } as never,
        { lastSeq: 0, lastHash: null },
        new Date(),
      );
    });
  });

  it('denies a caller who is not a member of the organisation (RBAC-9)', async () => {
    getSessionMock.mockResolvedValue(fakeActor());
    getCompositionRootMock.mockReturnValue(makeFakeCompositionRoot({ membershipsByKey: {} }));

    const result = await createSite(validInput());

    expect(result).toEqual({
      ok: false,
      error: { code: 'no-membership', message: expect.any(String) },
    });
    expect(runSiteAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('denies a staff member, whose default matrix lacks sites.manage', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'staff-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/staff-1`]: fakeMembership({ orgId, userId: 'staff-1', role: 'staff' }),
        },
      }),
    );

    const result = await createSite(validInput());

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runSiteAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('denies an unauthenticated caller', async () => {
    getSessionMock.mockResolvedValue(null);
    getCompositionRootMock.mockReturnValue(makeFakeCompositionRoot());

    const result = await createSite(validInput());

    expect(result).toEqual({
      ok: false,
      error: { code: 'unauthenticated', message: expect.any(String) },
    });
  });

  it('lets an owner past the authorization gate and commits the audited transaction', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'owner-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/owner-1`]: fakeMembership({ orgId, userId: 'owner-1', role: 'owner' }),
        },
      }),
    );

    const result = await createSite(validInput());

    expect(result.ok).toBe(true);
    expect(runSiteAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });

  it('lets a manager (default matrix grants sites.manage) past the authorization gate', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'mgr-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/mgr-1`]: fakeMembership({ orgId, userId: 'mgr-1', role: 'manager' }),
        },
      }),
    );

    const result = await createSite(validInput());

    expect(result.ok).toBe(true);
    expect(runSiteAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });
});
