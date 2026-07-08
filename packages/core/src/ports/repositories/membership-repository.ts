import type { Membership } from '../../domain/membership.js';

export interface MembershipRepository {
  getByUser(orgId: string, userId: string): Promise<Membership | null>;
  listByOrg(orgId: string): Promise<Membership[]>;
  save(membership: Membership): Promise<void>;
}
