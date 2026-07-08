import { vi } from 'vitest';
import type {
  Invite,
  Membership,
  Organisation,
  RolePermissions,
  Site,
  SiteBilling,
} from '@sitelog/core';

/**
 * A hand-written in-memory double for `getCompositionRoot()`'s return
 * shape, built directly against `@sitelog/core`'s port interfaces
 * (`MembershipRepository`, `RolePermissionsRepository`, ...). Server-action
 * tests mock `@/lib/composition-root` to return one of these instead of
 * reaching Firestore — the repository/port boundary is the seam, per
 * ARCHITECTURE.md §2/§10 ("each action tested with in-memory repositories
 * ... injected via the composition root").
 *
 * `@sitelog/core/testing` (documented in ARCHITECTURE.md's directory tree)
 * doesn't exist yet in this codebase, so this fake lives in apps/web's own
 * test support instead of being imported from there.
 */
export interface FakeCompositionRoot {
  memberships: {
    getByUser: ReturnType<typeof vi.fn>;
    listByOrg: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  rolePermissions: {
    getByRole: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  siteBilling: {
    getBilling: ReturnType<typeof vi.fn>;
    updateBilling: ReturnType<typeof vi.fn>;
  };
  organisations: {
    getById: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  sites: {
    getById: ReturnType<typeof vi.fn>;
    listByOrg: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  invites: {
    getById: ReturnType<typeof vi.fn>;
    getByToken: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
  };
  db: Record<string, never>;
  ids: { newId: ReturnType<typeof vi.fn> };
  auditedTransactionDeps: {
    db: Record<string, never>;
    hashing: unknown;
    clock: { now: () => Date };
  };
}

export function makeFakeCompositionRoot(overrides?: {
  membershipsByKey?: Record<string, Membership>;
  rolePermissionsByRole?: Partial<Record<string, RolePermissions>>;
  siteBillingByKey?: Record<string, SiteBilling>;
  organisationsById?: Record<string, Organisation>;
  sitesByKey?: Record<string, Site>;
  invitesByToken?: Record<string, Invite>;
  now?: Date;
}): FakeCompositionRoot {
  const memberships = overrides?.membershipsByKey ?? {};
  const rolePermissions = overrides?.rolePermissionsByRole ?? {};
  const siteBilling = overrides?.siteBillingByKey ?? {};
  const organisations = overrides?.organisationsById ?? {};
  const sites = overrides?.sitesByKey ?? {};
  const invites = overrides?.invitesByToken ?? {};

  return {
    memberships: {
      getByUser: vi.fn(
        async (orgId: string, userId: string) => memberships[`${orgId}/${userId}`] ?? null,
      ),
      listByOrg: vi.fn(async (orgId: string) =>
        Object.values(memberships).filter((m) => m.orgId === orgId),
      ),
      save: vi.fn(async () => undefined),
    },
    rolePermissions: {
      getByRole: vi.fn(
        async (orgId: string, role: string) => rolePermissions[`${orgId}/${role}`] ?? null,
      ),
      save: vi.fn(async () => undefined),
    },
    siteBilling: {
      getBilling: vi.fn(
        async (orgId: string, siteId: string) => siteBilling[`${orgId}/${siteId}`] ?? null,
      ),
      updateBilling: vi.fn(async () => undefined),
    },
    organisations: {
      getById: vi.fn(async (orgId: string) => organisations[orgId] ?? null),
      save: vi.fn(async () => undefined),
    },
    sites: {
      getById: vi.fn(async (orgId: string, siteId: string) => sites[`${orgId}/${siteId}`] ?? null),
      listByOrg: vi.fn(async (orgId: string) =>
        Object.values(sites).filter((s) => s.orgId === orgId),
      ),
      save: vi.fn(async () => undefined),
    },
    invites: {
      getById: vi.fn(async () => null),
      getByToken: vi.fn(async (token: string) => invites[token] ?? null),
      save: vi.fn(async () => undefined),
    },
    db: {},
    ids: { newId: vi.fn(() => 'generated-id') },
    auditedTransactionDeps: {
      db: {},
      hashing: {},
      clock: { now: () => overrides?.now ?? new Date('2026-07-08T00:00:00.000Z') },
    },
  };
}

export function fakeMembership(
  overrides: Partial<Membership> & Pick<Membership, 'orgId' | 'userId' | 'role'>,
): Membership {
  return {
    email: `${overrides.userId}@example.com`,
    status: 'active',
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    invitedBy: 'owner-1',
    ...overrides,
  };
}

export function fakeSiteBilling(overrides?: Partial<SiteBilling>): SiteBilling {
  return {
    stripeCustomerId: null,
    stripeSubscriptionId: null,
    status: 'active',
    trialEndsAt: new Date('2099-01-01T00:00:00.000Z'),
    currentPeriodEnd: null,
    ...overrides,
  };
}

export function fakeActor(
  overrides?: Partial<{ uid: string; email: string | null; emailVerified: boolean }>,
) {
  return {
    uid: 'user-1',
    email: 'user1@example.com',
    emailVerified: true,
    decoded: {} as never,
    ...overrides,
  };
}
