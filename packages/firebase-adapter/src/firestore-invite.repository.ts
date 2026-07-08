import type { Invite, InviteRepository } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import { inviteDoc, invitesCollection } from './collections.js';
import { inviteFromFirestore, inviteToFirestore, type FirestoreInvite } from './converters.js';

export class FirestoreInviteRepository implements InviteRepository {
  constructor(private readonly db: Firestore) {}

  async getById(orgId: string, inviteId: string): Promise<Invite | null> {
    const snap = await inviteDoc(this.db, orgId, inviteId).get();
    if (!snap.exists) {
      return null;
    }
    return inviteFromFirestore(snap.data() as FirestoreInvite);
  }

  async getByToken(token: string): Promise<Invite | null> {
    const snap = await this.db
      .collectionGroup('invites')
      .where('token', '==', token)
      .limit(1)
      .get();
    const doc = snap.docs[0];
    if (!doc) {
      return null;
    }
    return inviteFromFirestore(doc.data() as FirestoreInvite);
  }

  async save(invite: Invite): Promise<void> {
    await inviteDoc(this.db, invite.orgId, invite.id).set(inviteToFirestore(invite));
  }
}

export function listPendingInvitesByOrg(db: Firestore, orgId: string) {
  return invitesCollection(db, orgId).where('status', '==', 'pending').get();
}
