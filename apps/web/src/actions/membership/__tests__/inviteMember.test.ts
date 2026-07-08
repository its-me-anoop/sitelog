import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  fakeMembership,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';

const { getSessionMock, getCompositionRootMock, revalidatePathMock, runOrgAuditedTransactionMock } =
  vi.hoisted(() => ({
    getSessionMock: vi.fn(),
    getCompositionRootMock: vi.fn(),
    revalidatePathMock: vi.fn(),
    runOrgAuditedTransactionMock: vi.fn(),
  }));

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('next/cache', () => ({ revalidatePath: revalidatePathMock }));
vi.mock('@sitelog/firebase-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sitelog/firebase-adapter')>();
  return {
    ...actual,
    runOrgAuditedTransaction: runOrgAuditedTransactionMock,
    inviteDoc: vi.fn(() => ({})),
  };
});

const { inviteMember } = await import('@/actions/membership/inviteMember');

const orgId = 'org-1';

describe('inviteMember', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runOrgAuditedTransactionMock.mockImplementation(async (_deps, _orgId, build) => {
      await build(
        { set: vi.fn(), get: vi.fn() } as never,
        { lastSeq: 0, lastHash: null },
        new Date(),
      );
    });
  });

  it('denies a staff member, who lacks team.manage', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'staff-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/staff-1`]: fakeMembership({ orgId, userId: 'staff-1', role: 'staff' }),
        },
      }),
    );

    const result = await inviteMember({ orgId, email: 'new@example.com', role: 'staff' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('denies a non-member entirely', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'outsider-1' }));
    getCompositionRootMock.mockReturnValue(makeFakeCompositionRoot());

    const result = await inviteMember({ orgId, email: 'new@example.com', role: 'staff' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'no-membership', message: expect.any(String) },
    });
  });

  it('lets a manager (default matrix grants team.manage) past the authorization gate', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ uid: 'mgr-1' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({
        membershipsByKey: {
          [`${orgId}/mgr-1`]: fakeMembership({ orgId, userId: 'mgr-1', role: 'manager' }),
        },
      }),
    );

    const result = await inviteMember({ orgId, email: 'new@example.com', role: 'staff' });

    expect(result.ok).toBe(true);
    expect(runOrgAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });
});
