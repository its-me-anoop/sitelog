import type { Membership, MembershipRepository } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import { memberDoc, membersCollection, organisationDoc, userOrgDoc } from './collections.js';
import {
  membershipFromFirestore,
  membershipToFirestore,
  type FirestoreMembership,
} from './converters.js';

/**
 * ADR-2: `organisations/{orgId}/members/{userId}` is the source of truth;
 * `users/{userId}/orgs/{orgId}` is a denormalized mirror written in the
 * same transaction. `save()` writes both — callers that are already inside
 * a Firestore transaction should use `writeMembership` below instead, which
 * takes the transaction explicitly so both writes are atomic with whatever
 * else the caller is doing (e.g. the audit append).
 */
export class FirestoreMembershipRepository implements MembershipRepository {
  constructor(private readonly db: Firestore) {}

  async getByUser(orgId: string, userId: string): Promise<Membership | null> {
    const snap = await memberDoc(this.db, orgId, userId).get();
    if (!snap.exists) {
      return null;
    }
    return membershipFromFirestore(snap.data() as FirestoreMembership);
  }

  async listByOrg(orgId: string): Promise<Membership[]> {
    const snap = await membersCollection(this.db, orgId).get();
    return snap.docs.map((doc) => membershipFromFirestore(doc.data() as FirestoreMembership));
  }

  async save(membership: Membership): Promise<void> {
    await this.db.runTransaction(async (tx) => {
      const orgSnap = await tx.get(organisationDoc(this.db, membership.orgId));
      const orgName = orgSnap.exists ? ((orgSnap.data() as { name: string }).name ?? '') : '';
      writeMembershipMirror(this.db, tx, membership, orgName);
    });
  }
}

/** Writes both the source-of-truth member doc and the `users/{uid}/orgs/{orgId}`
 * mirror inside a transaction the caller controls (ADR-2). `orgName` and
 * `siteCount` populate the mirror's denormalized display fields. */
export function writeMembershipMirror(
  db: Firestore,
  tx: FirebaseFirestore.Transaction,
  membership: Membership,
  orgName: string,
  siteCount = 0,
): void {
  tx.set(memberDoc(db, membership.orgId, membership.userId), membershipToFirestore(membership));
  tx.set(userOrgDoc(db, membership.userId, membership.orgId), {
    role: membership.role,
    orgName,
    siteCount,
  });
}
