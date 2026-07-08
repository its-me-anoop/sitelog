import type { Invite } from '../../domain/invite.js';

export interface InviteRepository {
  getById(orgId: string, inviteId: string): Promise<Invite | null>;
  getByToken(token: string): Promise<Invite | null>;
  save(invite: Invite): Promise<void>;
}
