import type { Site, SiteBilling, SiteBillingRepository, SiteRepository } from '@sitelog/core';
import type { Firestore } from 'firebase-admin/firestore';
import { siteDoc, sitesCollection } from './collections.js';
import {
  siteBillingFromFirestore,
  siteBillingToFirestore,
  siteFromFirestore,
  siteToFirestore,
  type FirestoreSite,
  type FirestoreSiteBilling,
} from './converters.js';

const TRIAL_LENGTH_DAYS = 30;

/**
 * `Site` (core) does not model the `billing` map — kept as a separate
 * `SiteBilling` type (see `packages/core/src/domain/site-billing.ts`) so
 * this repository, not `SiteRepository`'s consumers, owns preserving it.
 * A true no-card trial is seeded on first save, and preserved unmodified on
 * every subsequent `save()` so this repository never clobbers billing state
 * that `FirestoreSiteBillingRepository` (below) owns.
 */
export class FirestoreSiteRepository implements SiteRepository {
  constructor(private readonly db: Firestore) {}

  async getById(orgId: string, siteId: string): Promise<Site | null> {
    const snap = await siteDoc(this.db, orgId, siteId).get();
    if (!snap.exists) {
      return null;
    }
    return siteFromFirestore(snap.data() as FirestoreSite);
  }

  async listByOrg(orgId: string): Promise<Site[]> {
    const snap = await sitesCollection(this.db, orgId).get();
    return snap.docs.map((doc) => siteFromFirestore(doc.data() as FirestoreSite));
  }

  async save(site: Site): Promise<void> {
    const ref = siteDoc(this.db, site.orgId, site.id);
    const existing = await ref.get();
    const billing: FirestoreSiteBilling = existing.exists
      ? (existing.data() as FirestoreSite).billing
      : siteBillingToFirestore({
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          status: 'trialing',
          trialEndsAt: new Date(site.createdAt.getTime() + TRIAL_LENGTH_DAYS * 24 * 60 * 60 * 1000),
          currentPeriodEnd: null,
        });
    await ref.set(siteToFirestore(site, billing));
  }
}

/**
 * Narrow billing-only port (ISP — see `SiteBillingRepository`'s doc
 * comment). Reads/writes only the `billing` map on the site document,
 * never touching the rest of the site so it can never accidentally
 * overwrite site metadata it doesn't own.
 */
export class FirestoreSiteBillingRepository implements SiteBillingRepository {
  constructor(private readonly db: Firestore) {}

  async getBilling(orgId: string, siteId: string): Promise<SiteBilling | null> {
    const snap = await siteDoc(this.db, orgId, siteId).get();
    if (!snap.exists) {
      return null;
    }
    const data = snap.data() as FirestoreSite;
    return siteBillingFromFirestore(data.billing);
  }

  async updateBilling(orgId: string, siteId: string, billing: SiteBilling): Promise<void> {
    const firestoreBilling: FirestoreSiteBilling = siteBillingToFirestore(billing);
    await siteDoc(this.db, orgId, siteId).set({ billing: firestoreBilling }, { merge: true });
  }
}
