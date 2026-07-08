import type { RolePermissions } from '../../domain/role-permissions.js';
import type { Role } from '../../policy/permissions.js';

export interface RolePermissionsRepository {
  getByRole(orgId: string, role: Exclude<Role, 'owner'>): Promise<RolePermissions | null>;
  save(rolePermissions: RolePermissions): Promise<void>;
}
