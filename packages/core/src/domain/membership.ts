import type { Role } from '../policy/permissions.js';

/** RBAC-1: every user holds exactly one role per organisation. */
export interface Membership {
  orgId: string;
  userId: string;
  /** Denormalized for display, per ARCHITECTURE.md §4. */
  email: string;
  role: Role;
  status: 'active';
  createdAt: Date;
  invitedBy: string;
}
