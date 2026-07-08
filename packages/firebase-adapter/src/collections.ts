import type { Firestore, CollectionReference, DocumentReference } from 'firebase-admin/firestore';

/**
 * Collection/document path builders, per ARCHITECTURE.md §4. Centralised so
 * no repository hand-builds a path string, and so the org-level audit chain
 * (see `org-audit-chain.ts`) reuses the identical `_auditChain`/`auditEvents`
 * shape as the per-site chain without duplicating the padding logic.
 */

/** `auditEvents/{paddedSeq}` — zero-padded to 10 digits so lexicographic
 * document-id ordering matches numeric ordering (ARCHITECTURE.md §7). */
export function paddedSeq(seq: number): string {
  return String(seq).padStart(10, '0');
}

export function organisationsCollection(db: Firestore): CollectionReference {
  return db.collection('organisations');
}

export function organisationDoc(db: Firestore, orgId: string): DocumentReference {
  return organisationsCollection(db).doc(orgId);
}

export function sitesCollection(db: Firestore, orgId: string): CollectionReference {
  return organisationDoc(db, orgId).collection('sites');
}

export function siteDoc(db: Firestore, orgId: string, siteId: string): DocumentReference {
  return sitesCollection(db, orgId).doc(siteId);
}

export function siteAuditChainStateDoc(
  db: Firestore,
  orgId: string,
  siteId: string,
): DocumentReference {
  return siteDoc(db, orgId, siteId).collection('_auditChain').doc('state');
}

export function siteAuditEventsCollection(
  db: Firestore,
  orgId: string,
  siteId: string,
): CollectionReference {
  return siteDoc(db, orgId, siteId).collection('auditEvents');
}

export function siteAuditEventDoc(
  db: Firestore,
  orgId: string,
  siteId: string,
  seq: number,
): DocumentReference {
  return siteAuditEventsCollection(db, orgId, siteId).doc(paddedSeq(seq));
}

/**
 * Org-level audit chain — NOT part of ARCHITECTURE.md §4's data model,
 * which only defines a per-site chain. `auth.login` is an org-level event
 * (a user logs in to an organisation account, not to a specific site), so
 * there is no natural site to attach it to. Per the task's explicit
 * fallback instruction ("if genuinely unspecified, put org-level events in
 * an org-level audit chain using the same core primitives, and say so"),
 * this mirrors the exact same `_auditChain/state` + `auditEvents/{paddedSeq}`
 * shape one level up, at `organisations/{orgId}/_auditChain` and
 * `organisations/{orgId}/auditEvents`. It reuses `@sitelog/core`'s
 * `appendAuditEvent`/`ChainState`/`AuditEvent` primitives unmodified, with
 * `AuditEvent.siteId` populated with the string `"org"` (there is no site in
 * scope) so the field is never left semantically ambiguous with a real site id.
 */
export const ORG_LEVEL_CHAIN_SCOPE_ID = 'org';

export function orgAuditChainStateDoc(db: Firestore, orgId: string): DocumentReference {
  return organisationDoc(db, orgId).collection('_auditChain').doc('state');
}

export function orgAuditEventsCollection(db: Firestore, orgId: string): CollectionReference {
  return organisationDoc(db, orgId).collection('auditEvents');
}

export function orgAuditEventDoc(db: Firestore, orgId: string, seq: number): DocumentReference {
  return orgAuditEventsCollection(db, orgId).doc(paddedSeq(seq));
}

export function membersCollection(db: Firestore, orgId: string): CollectionReference {
  return organisationDoc(db, orgId).collection('members');
}

export function memberDoc(db: Firestore, orgId: string, userId: string): DocumentReference {
  return membersCollection(db, orgId).doc(userId);
}

export function invitesCollection(db: Firestore, orgId: string): CollectionReference {
  return organisationDoc(db, orgId).collection('invites');
}

export function inviteDoc(db: Firestore, orgId: string, inviteId: string): DocumentReference {
  return invitesCollection(db, orgId).doc(inviteId);
}

export function rolePermissionsCollection(db: Firestore, orgId: string): CollectionReference {
  return organisationDoc(db, orgId).collection('rolePermissions');
}

export function rolePermissionsDoc(db: Firestore, orgId: string, role: string): DocumentReference {
  return rolePermissionsCollection(db, orgId).doc(role);
}

export function userDoc(db: Firestore, userId: string): DocumentReference {
  return db.collection('users').doc(userId);
}

export function userOrgsCollection(db: Firestore, userId: string): CollectionReference {
  return userDoc(db, userId).collection('orgs');
}

export function userOrgDoc(db: Firestore, userId: string, orgId: string): DocumentReference {
  return userOrgsCollection(db, userId).doc(orgId);
}
