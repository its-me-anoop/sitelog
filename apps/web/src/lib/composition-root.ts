import "server-only";
import {
  WebCryptoHashingAdapter,
  type Clock,
} from "@sitelog/core";
import {
  getAdminFirestore,
  FirestoreOrganisationRepository,
  FirestoreSiteRepository,
  FirestoreSiteBillingRepository,
  FirestoreMembershipRepository,
  FirestoreRolePermissionsRepository,
  FirestoreInviteRepository,
  FirestoreAuditEventRepository,
  UuidIdGenerator,
  type AuditedTransactionDeps,
} from "@sitelog/firebase-adapter";

/**
 * The composition root (ARCHITECTURE.md §2): the only place concrete
 * Firestore adapters are wired into the ports `@sitelog/core` and the
 * server action layer depend on. Everything here is `server-only` —
 * accidentally importing it from a client component fails the build.
 */

const systemClock: Clock = { now: () => new Date() };

let cached:
  | {
      db: ReturnType<typeof getAdminFirestore>;
      hashing: WebCryptoHashingAdapter;
      clock: Clock;
      ids: UuidIdGenerator;
      organisations: FirestoreOrganisationRepository;
      sites: FirestoreSiteRepository;
      siteBilling: FirestoreSiteBillingRepository;
      memberships: FirestoreMembershipRepository;
      rolePermissions: FirestoreRolePermissionsRepository;
      invites: FirestoreInviteRepository;
      auditEvents: FirestoreAuditEventRepository;
      auditedTransactionDeps: AuditedTransactionDeps;
    }
  | undefined;

export function getCompositionRoot() {
  if (cached) {
    return cached;
  }
  const db = getAdminFirestore();
  const hashing = new WebCryptoHashingAdapter();
  cached = {
    db,
    hashing,
    clock: systemClock,
    ids: new UuidIdGenerator(),
    organisations: new FirestoreOrganisationRepository(db),
    sites: new FirestoreSiteRepository(db),
    siteBilling: new FirestoreSiteBillingRepository(db),
    memberships: new FirestoreMembershipRepository(db),
    rolePermissions: new FirestoreRolePermissionsRepository(db),
    invites: new FirestoreInviteRepository(db),
    auditEvents: new FirestoreAuditEventRepository(db),
    auditedTransactionDeps: { db, hashing, clock: systemClock },
  };
  return cached;
}
