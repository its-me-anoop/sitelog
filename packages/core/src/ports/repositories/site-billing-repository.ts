import type { SiteBilling } from '../../domain/site-billing.js';

/**
 * Deliberately separate from `SiteRepository` (ISP, ARCHITECTURE.md §3):
 * `authorize()` and the billing page only ever need a site's billing map,
 * never the rest of the site document, so they depend on this narrow port
 * instead of the fatter one.
 */
export interface SiteBillingRepository {
  getBilling(orgId: string, siteId: string): Promise<SiteBilling | null>;
  /** Applied by the Subscribe action (on Checkout completion metadata isn't
   * available yet, so this is also used by the webhook handler — see
   * ARCHITECTURE.md §9) and by the Stripe webhook route to sync
   * subscription status changes onto the site document. */
  updateBilling(orgId: string, siteId: string, billing: SiteBilling): Promise<void>;
}
