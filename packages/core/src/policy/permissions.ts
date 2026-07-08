/**
 * The single permission policy module (ARCHITECTURE.md §8), consumed by UI
 * (courtesy hiding), server actions (authoritative check) and Firestore
 * rules (defense-in-depth, reading the same stored matrix).
 */

export type Role = 'owner' | 'manager' | 'staff' | 'auditor';

/**
 * RBAC-2's launch key set, plus `sites.manage` (M1 addition: site
 * create/retire/settings, defaulting to Owner + Manager). Kept as a closed
 * union for now — OCP is satisfied by `can()` never needing to change when
 * a key is added, not by the union itself being open.
 */
export type PermissionKey =
  | 'dashboard.view'
  | 'checks.log'
  | 'checks.amend'
  | 'schedules.manage'
  | 'history.view'
  | 'packs.export'
  | 'team.view'
  | 'team.manage'
  | 'permissions.manage'
  | 'sites.manage';

export type BillingStatus = 'trialing' | 'active' | 'trial_expired' | 'past_due' | 'canceled';

export type RolePermissionsMatrix = Record<Exclude<Role, 'owner'>, PermissionKey[]>;

/** RBAC-4's default matrix. `sites.manage` is an M1 addition, defaulted to
 * Owner + Manager, matching the rest of the site-administration keys. */
export const DEFAULT_ROLE_PERMISSIONS: RolePermissionsMatrix = {
  manager: [
    'dashboard.view',
    'checks.log',
    'checks.amend',
    'schedules.manage',
    'history.view',
    'packs.export',
    'team.view',
    'team.manage',
    'sites.manage',
  ],
  staff: ['dashboard.view', 'checks.log'],
  auditor: ['dashboard.view', 'history.view'],
};

/** BIL-1: while a site's billing is not in good standing, every permission
 * collapses to this read-only set, regardless of role or stored matrix. */
const READ_ONLY_ALLOWED: ReadonlySet<PermissionKey> = new Set(['dashboard.view', 'history.view']);

const READ_ONLY_BILLING_STATUSES: ReadonlySet<BillingStatus> = new Set([
  'trial_expired',
  'past_due',
  'canceled',
]);

function isReadOnlyBilling(status: BillingStatus): boolean {
  return READ_ONLY_BILLING_STATUSES.has(status);
}

export interface PermissionContext {
  role: Role;
  matrix: RolePermissionsMatrix;
  billingStatus: BillingStatus;
}

export function can(ctx: PermissionContext, key: PermissionKey): boolean {
  if (isReadOnlyBilling(ctx.billingStatus) && !READ_ONLY_ALLOWED.has(key)) {
    return false;
  }

  // RBAC-3: the Owner role always holds every permission and cannot be
  // reduced, regardless of what the stored matrix says — this is what
  // prevents an Owner from ever locking themselves out.
  if (ctx.role === 'owner') {
    return true;
  }

  return (ctx.matrix[ctx.role] ?? DEFAULT_ROLE_PERMISSIONS[ctx.role]).includes(key);
}
