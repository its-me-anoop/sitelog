import type { Role, RolePermissions, RolePermissionsRepository } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import { rolePermissionsDoc } from './collections.js';
import {
  rolePermissionsFromFirestore,
  rolePermissionsToFirestore,
  type FirestoreRolePermissions,
} from './converters.js';

export class FirestoreRolePermissionsRepository implements RolePermissionsRepository {
  constructor(private readonly db: Firestore) {}

  async getByRole(orgId: string, role: Exclude<Role, 'owner'>): Promise<RolePermissions | null> {
    const snap = await rolePermissionsDoc(this.db, orgId, role).get();
    if (!snap.exists) {
      return null;
    }
    return rolePermissionsFromFirestore(snap.data() as FirestoreRolePermissions);
  }

  async save(rolePermissions: RolePermissions): Promise<void> {
    await rolePermissionsDoc(this.db, rolePermissions.orgId, rolePermissions.role).set(
      rolePermissionsToFirestore(rolePermissions),
    );
  }
}
