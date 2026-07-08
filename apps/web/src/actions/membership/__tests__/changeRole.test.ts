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
  revokeSessionsMock,
  runOrgAuditedTransactionMock,
} = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  getCompositionRootMock: vi.fn(),
  revalidatePathMock: vi.fn(),
  revokeSessionsMock: vi.fn(async () => undefined),
  runOrgAuditedTransactionMock: vi.fn(),
}));

vi.mock('@/lib/session', () => ({
  getSession: getSessionMock,
  revokeSessions: revokeSessionsMock,
}));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@sitelog/firebase-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sitelog/firebase-adapter')>();
  return {
    ...actual,
    runOrgAuditedTransaction: runOrgAuditedTransactionMock,
    memberDoc: vi.fn(() => ({})),
    userOrgDoc: vi.fn(() => ({})),
  };
});

const { changeRole } = await import('@/actions/membership/changeRole');

const orgId = 'org-1';

describe('changeRole', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runOrgAuditedTransactionMock.mockImplementation(async (_deps, _orgId, build) => {
      // changeRole.ts re-reads the target member inside the transaction
      // (optimistic-concurrency safety) rather than trusting a
      // pre-transaction snapshot.
      const tx = {
        set: vi.fn(),
        get: vi.fn(async () => ({
          exists: true,
          data: () => ({
            role: 'staff',
            email: 'staff-1@example.com',
            createdAt: new Date('2026-01-01T00:00:00.000Z'),
          }),
        })),
      };
      await build(tx as never, { lastSeq: 0, lastHash: null }, new Date());
    });
  });

  it('denies a manager, who lacks permissions.manage (Owner-only, RBAC-3)', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'mgr-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/mgr-1`]: fakeMembership({ orgId, userId: 'mgr-1', role: 'manager' }),
          [`${orgId}/staff-1`]: fakeMembership({ orgId, userId: 'staff-1', role: 'staff' }),
        },
      }),
    );

    const result = await changeRole({ orgId, userId: 'staff-1', newRole: 'manager' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it("lets the Owner past the authorization gate and revokes the target's sessions", async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'owner-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/owner-1`]: fakeMembership({ orgId, userId: 'owner-1', role: 'owner' }),
          [`${orgId}/staff-1`]: fakeMembership({ orgId, userId: 'staff-1', role: 'staff' }),
        },
      }),
    );

    const result = await changeRole({ orgId, userId: 'staff-1', newRole: 'manager' });

    expect(result.ok).toBe(true);
    expect(runOrgAuditedTransactionMock).toHaveBeenCalledTimes(1);
    expect(revokeSessionsMock).toHaveBeenCalledWith('staff-1');
  });
});
