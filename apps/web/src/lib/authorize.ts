import 'server-only';
import {
  can,
  resolveEffectiveBillingStatus,
  DEFAULT_ROLE_PERMISSIONS,
  type BillingStatus,
  type PermissionKey,
  type Role,
  type RolePermissionsMatrix,
} from '@sitelog/core';
import { getCompositionRoot } from './composition-root';
import { getSession, type Actor } from './session';

/**
 * The single authoritative permission check for every server action and
 * server-rendered page (ARCHITECTURE.md §6/§8): load the actor's role for
 * the org in question fresh from Firestore, load the org's stored
 * permissions matrix, and call core's `can()` — never trust a
 * client-asserted role or permission decision.
 */

export type AuthorizeResult =
  | { allowed: true; actor: Actor; role: Role }
  | { allowed: false; reason: 'unauthenticated' }
  | { allowed: false; reason: 'no-membership' }
  | { allowed: false; reason: 'forbidden' };

export interface AuthorizeOptions {
  /**
   * BIL-1's read-time trial-expiry check: when the permission being
   * evaluated is scoped to a specific site (e.g. `sites.manage` on an
   * *existing* site), pass that site's id so `authorize()` loads its
   * billing state fresh and collapses `can()`'s effective permission set to
   * read-only once the trial has lapsed with no subscription attached
   * (ARCHITECTURE.md §9). This is the wiring `can()`'s `billingStatus`
   * parameter depends on — previously every call site defaulted it to a
   * hardcoded, non-restrictive `"trialing"` and never passed a real value,
   * so BIL-1's read-only enforcement was defined in `can()` but never
   * actually reachable. Fixed here; callers updated accordingly.
   *
   * Omit for org-level permissions that aren't scoped to one site (e.g.
   * `team.manage`, `permissions.manage`, creating a brand new site) — an
   * org can have many sites in different billing states, so no single
   * site's status should gate an org-wide action.
   */
  siteId?: string;
}

/** RBAC-9: authorize() never silently no-ops — every caller gets an
 * explicit, typed result and the UI is responsible for surfacing it. */
export async function authorize(
  orgId: string,
  permission: PermissionKey,
  options: AuthorizeOptions = {},
): Promise<AuthorizeResult> {
  const actor = await getSession();
  if (!actor) {
    return { allowed: false, reason: 'unauthenticated' };
  }

  const { memberships } = getCompositionRoot();
  const membership = await memberships.getByUser(orgId, actor.uid);
  if (!membership) {
    return { allowed: false, reason: 'no-membership' };
  }

  const [matrix, billingStatus] = await Promise.all([
    loadRolePermissionsMatrix(orgId),
    resolveSiteBillingStatus(orgId, options.siteId),
  ]);
  const allowed = can({ role: membership.role, matrix, billingStatus }, permission);
  if (!allowed) {
    return { allowed: false, reason: 'forbidden' };
  }
  return { allowed: true, actor, role: membership.role };
}

/**
 * Resolves the effective billing status to feed `can()`. No `siteId` (an
 * org-level permission) or a site whose billing doc can't be found (the
 * action's own not-found handling deals with a missing site — see e.g.
 * `updateSite.ts`) both resolve to `"active"`, i.e. non-restrictive: the
 * absence of a specific site is never itself a reason to deny.
 */
async function resolveSiteBillingStatus(
  orgId: string,
  siteId: string | undefined,
): Promise<BillingStatus> {
  if (!siteId) {
    return 'active';
  }
  const { siteBilling } = getCompositionRoot();
  const billing = await siteBilling.getBilling(orgId, siteId);
  if (!billing) {
    return 'active';
  }
  return resolveEffectiveBillingStatus(billing, new Date());
}

/** Builds the full matrix from whatever `rolePermissions` docs are stored,
 * falling back to `DEFAULT_ROLE_PERMISSIONS` per role — matches
 * `can()`'s own per-role fallback (ARCHITECTURE.md §8), so a partially
 * seeded org (or one seeded before a new permission key existed) still
 * resolves sensibly. */
async function loadRolePermissionsMatrix(orgId: string): Promise<RolePermissionsMatrix> {
  const { rolePermissions } = getCompositionRoot();
  const roles: Exclude<Role, 'owner'>[] = ['manager', 'staff', 'auditor'];
  const entries = await Promise.all(
    roles.map(async (role) => {
      const stored = await rolePermissions.getByRole(orgId, role);
      return [role, stored?.permissions ?? DEFAULT_ROLE_PERMISSIONS[role]] as const;
    }),
  );
  return Object.fromEntries(entries) as RolePermissionsMatrix;
}

export async function requireActor(): Promise<Actor | null> {
  return getSession();
}
