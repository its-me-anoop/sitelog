import { Timestamp } from 'firebase-admin/firestore';
import type {
  Site,
  Organisation,
  Membership,
  Invite,
  RolePermissions,
  AuditEvent,
} from '@sitelog/core';

/** Firestore document shape helpers — narrow, hand-written converters rather
 * than a generic `withConverter` abstraction, since each aggregate's
 * Timestamp <-> Date fields differ (SRP: one converter per aggregate). */

export type FirestoreSite = Omit<Site, 'createdAt' | 'retiredAt'> & {
  createdAt: Timestamp;
  retiredAt: Timestamp | null;
  status: 'active' | 'retired';
  billing: {
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    status: 'trialing' | 'active' | 'trial_expired' | 'past_due' | 'canceled';
    trialEndsAt: Timestamp;
    currentPeriodEnd: Timestamp | null;
  };
};

export function siteToFirestore(site: Site, billing: FirestoreSite['billing']): FirestoreSite {
  return {
    ...site,
    createdAt: Timestamp.fromDate(site.createdAt),
    retiredAt: site.retiredAt ? Timestamp.fromDate(site.retiredAt) : null,
    status: site.retired ? 'retired' : 'active',
    billing,
  };
}

export function siteFromFirestore(data: FirestoreSite): Site {
  return {
    id: data.id,
    orgId: data.orgId,
    name: data.name,
    address: data.address,
    timezone: data.timezone,
    workingDays: data.workingDays,
    bankHolidayRegion: data.bankHolidayRegion,
    bankHolidayOverrides: data.bankHolidayOverrides,
    closures: data.closures,
    retired: data.status === 'retired',
    retiredAt: data.retiredAt ? data.retiredAt.toDate() : null,
    createdAt: data.createdAt.toDate(),
    createdBy: data.createdBy,
  };
}

export type FirestoreOrganisation = Omit<Organisation, 'createdAt'> & { createdAt: Timestamp };

export function organisationToFirestore(org: Organisation): FirestoreOrganisation {
  return { ...org, createdAt: Timestamp.fromDate(org.createdAt) };
}

export function organisationFromFirestore(data: FirestoreOrganisation): Organisation {
  return { ...data, createdAt: data.createdAt.toDate() };
}

export type FirestoreMembership = Omit<Membership, 'createdAt'> & { createdAt: Timestamp };

export function membershipToFirestore(membership: Membership): FirestoreMembership {
  return { ...membership, createdAt: Timestamp.fromDate(membership.createdAt) };
}

export function membershipFromFirestore(data: FirestoreMembership): Membership {
  return { ...data, createdAt: data.createdAt.toDate() };
}

export type FirestoreInvite = Omit<Invite, 'createdAt' | 'expiresAt'> & {
  createdAt: Timestamp;
  expiresAt: Timestamp;
};

export function inviteToFirestore(invite: Invite): FirestoreInvite {
  return {
    ...invite,
    createdAt: Timestamp.fromDate(invite.createdAt),
    expiresAt: Timestamp.fromDate(invite.expiresAt),
  };
}

export function inviteFromFirestore(data: FirestoreInvite): Invite {
  return { ...data, createdAt: data.createdAt.toDate(), expiresAt: data.expiresAt.toDate() };
}

export type FirestoreRolePermissions = Omit<RolePermissions, 'updatedAt'> & { updatedAt: Timestamp };

export function rolePermissionsToFirestore(rp: RolePermissions): FirestoreRolePermissions {
  return { ...rp, updatedAt: Timestamp.fromDate(rp.updatedAt) };
}

export function rolePermissionsFromFirestore(data: FirestoreRolePermissions): RolePermissions {
  return { ...data, updatedAt: data.updatedAt.toDate() };
}

export type FirestoreAuditEvent = Omit<AuditEvent, 'timestamp'> & { timestamp: Timestamp };

export function auditEventToFirestore(event: AuditEvent): FirestoreAuditEvent {
  return { ...event, timestamp: Timestamp.fromDate(event.timestamp) };
}

export function auditEventFromFirestore(data: FirestoreAuditEvent): AuditEvent {
  return { ...data, timestamp: data.timestamp.toDate() };
}
