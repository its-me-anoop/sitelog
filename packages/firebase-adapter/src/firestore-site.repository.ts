import type { Site, SiteRepository } from '@sitelog/core';
import { Timestamp, type Firestore } from 'firebase-admin/firestore';
import { siteDoc, sitesCollection } from './collections.js';
import { siteFromFirestore, siteToFirestore, type FirestoreSite } from './converters.js';

const TRIAL_LENGTH_DAYS = 30;

/**
 * `Site` (core) does not model the `billing` map — that's Stripe/billing
 * scope, explicitly out of scope for this task (see ARCHITECTURE.md §9,
 * "next task"). This adapter still writes the schema-correct `billing`
 * field on every site document (per the task's "respect the architecture's
 * billing fields" instruction): a true no-card trial is seeded on first
 * save, and preserved unmodified on every subsequent save so this
 * repository never clobbers billing state a future Stripe integration owns.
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
    const billing: FirestoreSite['billing'] = existing.exists
      ? (existing.data() as FirestoreSite).billing
      : {
          stripeCustomerId: null,
          stripeSubscriptionId: null,
          status: 'trialing',
          trialEndsAt: Timestamp.fromMillis(site.createdAt.getTime() + TRIAL_LENGTH_DAYS * 24 * 60 * 60 * 1000),
          currentPeriodEnd: null,
        };
    await ref.set(siteToFirestore(site, billing));
  }
}
