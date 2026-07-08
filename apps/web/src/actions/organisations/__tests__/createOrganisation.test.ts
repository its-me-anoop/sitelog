import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fakeActor,
  makeFakeCompositionRoot,
} from '@/actions/__test-support__/fake-composition-root';

const { getSessionMock, getCompositionRootMock, runOrgAuditedTransactionMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  getCompositionRootMock: vi.fn(),
  runOrgAuditedTransactionMock: vi.fn(),
}));

vi.mock('@/lib/session', () => ({ getSession: getSessionMock }));
vi.mock('@/lib/composition-root', () => ({ getCompositionRoot: getCompositionRootMock }));
vi.mock('@sitelog/firebase-adapter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@sitelog/firebase-adapter')>();
  return {
    ...actual,
    runOrgAuditedTransaction: runOrgAuditedTransactionMock,
    organisationDoc: vi.fn(() => ({})),
    memberDoc: vi.fn(() => ({})),
    rolePermissionsDoc: vi.fn(() => ({})),
    userOrgDoc: vi.fn(() => ({})),
  };
});

const { createOrganisation } = await import('@/actions/organisations/createOrganisation');

describe('createOrganisation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getCompositionRootMock.mockReturnValue(makeFakeCompositionRoot());
    runOrgAuditedTransactionMock.mockImplementation(async (_deps, _orgId, build) => {
      const { result } = await build(
        { set: vi.fn(), get: vi.fn() } as never,
        { lastSeq: 0, lastHash: null },
        new Date(),
      );
      return result;
    });
  });

  it('denies an unauthenticated caller (RBAC-9)', async () => {
    getSessionMock.mockResolvedValue(null);

    const result = await createOrganisation({ name: 'Pembroke Group' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'unauthenticated', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('denies a signed-in caller whose email is not yet verified (ORG-1)', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ emailVerified: false }));

    const result = await createOrganisation({ name: 'Pembroke Group' });

    expect(result).toEqual({
      ok: false,
      error: { code: 'email-not-verified', message: expect.any(String) },
    });
    expect(runOrgAuditedTransactionMock).not.toHaveBeenCalled();
  });

  it('lets a verified, signed-in caller past the authorization gate', async () => {
    getSessionMock.mockResolvedValue(fakeActor({ emailVerified: true }));

    const result = await createOrganisation({ name: 'Pembroke Group' });

    expect(result.ok).toBe(true);
    expect(runOrgAuditedTransactionMock).toHaveBeenCalledTimes(1);
  });
});
