import type { PermissionKey, Role } from '../policy/permissions.js';

/**
 * The stored document shape for `organisations/{orgId}/rolePermissions/{role}`
 * (ARCHITECTURE.md §4/§8) — distinct from the in-memory `RolePermissionsMatrix`
 * consumed by `can()`. Owner is implicit and never stored (RBAC-3).
 */
export interface RolePermissions {
  orgId: string;
  role: Exclude<Role, 'owner'>;
  permissions: PermissionKey[];
  updatedAt: Date;
  updatedBy: string;
}
