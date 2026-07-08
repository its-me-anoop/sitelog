export interface Organisation {
  id: string;
  name: string;
  billingContactUserId: string;
  createdAt: Date;
  createdBy: string;
  /**
   * ARCHITECTURE.md §9: one Stripe Customer per Organisation, created lazily
   * on first Checkout (a trialing org with no subscription yet has never
   * needed one). `null` until then.
   */
  stripeCustomerId: string | null;
}
