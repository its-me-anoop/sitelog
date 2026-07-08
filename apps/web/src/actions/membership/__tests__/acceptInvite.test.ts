import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';
import type { Invite } from '@sitelog/core';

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
    memberDoc: vi.fn(() => ({})),
    userOrgDoc: vi.fn(() => ({})),
    organisationDoc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })) })),
  };
});

const { acceptInvite } = await import('@/actions/membership/acceptInvite');

const orgId = 'org-1';
const token = 'tok-1';

function pendingInvite(overrides?: Partial<Invite>): Invite {
  return {
    id: 'inv-1',
    orgId,
    email: 'invitee@example.com',
    role: 'staff',
    token,
    status: 'pending',
    expiresAt: new Date('2099-01-01T00:00:00.000Z'),
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    createdBy: 'owner-1',
    ...overrides,
  };
}

describe('acceptInvite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runOrgAuditedTransactionMock.mockImplementation(async (_deps, _orgId, build) => {
      // acceptInvite.ts re-reads the invite and the target membership
      // inside the transaction (race-safety against a double accept) —
      // the first `tx.get` is the invite (still pending), the second is
      // the membership doc (not yet created).
      let getCallCount = 0;
      const tx = {
        set: vi.fn(),
        get: vi.fn(async () => {
          getCallCount += 1;
          return getCallCount === 1
            ? { exists: true, data: () => ({ status: 'pending' }) }
            : { exists: false, data: () => undefined };
        }),
      };
      await build(tx as never, { lastSeq: 0, lastHash: null }, new Date());
    });
  });

  it('denies an unauthenticated caller', async () => {
    getSessionMock.mockResolvedValue(null);
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({ invitesByToken: { [token]: pendingInvite() } }),
    );

    const result = await acceptInvite({ token });

    expect(result).toEqual({
      ok: false,
      error: { code: 'unauthenticated', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it("denies a signed-in caller whose email doesn't match the invite", async () => {
    getSessionMock.mockResolvedValue(fakeActor({ email: 'someone-else@example.com' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({ invitesByToken: { [token]: pendingInvite() } }),
    );

    const result = await acceptInvite({ token });

    expect(result).toEqual({
      ok: false,
      error: { code: 'forbidden', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('lets a caller whose email matches the pending invite past the gate', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ email: 'invitee@example.com' }));
    getCompositionRootMock.mockReturnValue(
      makeFakeCompositionRoot({ invitesByToken: { [token]: pendingInvite() } }),
    );

    const result = await acceptInvite({ token });

    expect(result.ok).toBe(true);
    expect(runOrgAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });
});
