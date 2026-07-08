import type { Role } from '../policy/permissions.js';

/** RBAC-5: invitations by email with role selection; owner cannot be
 * invited directly. */
export interface Invite {
  id: string;
  orgId: string;
  email: string;
  role: Exclude<Role, 'owner'>;
  /** Opaque, used in the invite link. */
  token: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  /** createdAt + 14 days. */
  expiresAt: Date;
  createdAt: Date;
  createdBy: string;
}
