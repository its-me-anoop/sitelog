import "server-only";
import { can, DEFAULT_ROLE_PERMISSIONS, type BillingStatus, type PermissionKey, type Role, type RolePermissionsMatrix } from "@sitelog/core";
import { getCompositionRoot } from "./composition-root";
import { getSession, type Actor } from "./session";

/**
 * The single authoritative permission check for every server action and
 * server-rendered page (ARCHITECTURE.md §6/§8): load the actor's role for
 * the org in question fresh from Firestore, load the org's stored
 * permissions matrix, and call core's `can()` — never trust a
 * client-asserted role or permission decision.
 */

export type AuthorizeResult =
  | { allowed: true; actor: Actor; role: Role }
  | { allowed: false; reason: "unauthenticated" }
  | { allowed: false; reason: "no-membership" }
  | { allowed: false; reason: "forbidden" };

/** RBAC-9: authorize() never silently no-ops — every caller gets an
 * explicit, typed result and the UI is responsible for surfacing it. */
export async function authorize(
  orgId: string,
  permission: PermissionKey,
  billingStatus: BillingStatus = "trialing",
): Promise<AuthorizeResult> {
  const actor = await getSession();
  if (!actor) {
    return { allowed: false, reason: "unauthenticated" };
  }

  const { memberships } = getCompositionRoot();
  const membership = await memberships.getByUser(orgId, actor.uid);
  if (!membership) {
    return { allowed: false, reason: "no-membership" };
  }

  const matrix = await loadRolePermissionsMatrix(orgId);
  const allowed = can({ role: membership.role, matrix, billingStatus }, permission);
  if (!allowed) {
    return { allowed: false, reason: "forbidden" };
  }
  return { allowed: true, actor, role: membership.role };
}

/** Builds the full matrix from whatever `rolePermissions` docs are stored,
 * falling back to `DEFAULT_ROLE_PERMISSIONS` per role — matches
 * `can()`'s own per-role fallback (ARCHITECTURE.md §8), so a partially
 * seeded org (or one seeded before a new permission key existed) still
 * resolves sensibly. */
async function loadRolePermissionsMatrix(orgId: string): Promise<RolePermissionsMatrix> {
  const { rolePermissions } = getCompositionRoot();
  const roles: Exclude<Role, "owner">[] = ["manager", "staff", "auditor"];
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
