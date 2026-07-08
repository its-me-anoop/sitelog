import type { Metadata } from 'next';
import { resolveEffectiveBillingStatus } from '@sitelog/core';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { isStripeConfigured } from '@/lib/stripe';
import { daysRemaining } from '@/lib/billing-status-display';
import { formattedPricePerSite } from '@/lib/pricing';
import { BillingTable, type BillingSiteRow } from '@/components/billing/billing-table';
import { ManageBillingLink } from '@/components/billing/manage-billing-link';
import { StripeNotConfiguredPanel } from '@/components/billing/stripe-not-configured-panel';
import { OwnerOnlyPanel } from '@/components/billing/owner-only-panel';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

export const metadata: Metadata = { title: 'Billing — SiteLog' };

/**
 * BIL-1/BIL-2: Owner-only billing page listing every active site's
 * trial/subscription status, a per-site Subscribe action, and a link to
 * Stripe's customer portal. Non-Owners get a clear 403 panel, never a
 * silently empty or partially-hidden page (RBAC-9's "never silently
 * downgraded", applied to a role check that — per ARCHITECTURE.md §8 — is
 * deliberately not a `PermissionKey`).
 */
export default async function BillingPage({
  params,
  searchParams,
}: {
  params: Promise<{ orgId: string }>;
  searchParams: Promise<{ checkout?: string }>;
}) {
  const { orgId } = await params;
  const { checkout } = await searchParams;
  const actor = await getSession();
  const { memberships, organisations, sites, siteBilling } = getCompositionRoot();

  const membership = actor ? await memberships.getByUser(orgId, actor.uid) : null;
  if (!actor || !membership) {
    return <OwnerOnlyPanel />;
  }
  if (membership.role !== 'owner') {
    return <OwnerOnlyPanel />;
  }

  const stripeConfigured = isStripeConfigured();
  const [org, allSites] = await Promise.all([organisations.getById(orgId), sites.listByOrg(orgId)]);
  const activeSites = allSites.filter((site) => !site.retired);

  const now = new Date();
  const rows: BillingSiteRow[] = await Promise.all(
    activeSites.map(async (site) => {
      const billing = await siteBilling.getBilling(orgId, site.id);
      const effectiveStatus = billing ? resolveEffectiveBillingStatus(billing, now) : 'trialing';
      return {
        siteId: site.id,
        siteName: site.name,
        effectiveStatus,
        trialDaysLeft:
          billing && effectiveStatus === 'trialing'
            ? daysRemaining(billing.trialEndsAt.getTime(), now.getTime())
            : null,
        hasSubscription: Boolean(billing?.stripeSubscriptionId),
      } satisfies BillingSiteRow;
    }),
  );

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold text-text-primary">Billing</h1>
          <p className="mt-1 text-sm text-text-secondary">
            One subscription per active site, {formattedPricePerSite}/month. Every new site trials
            free for 30 days — no card required.
          </p>
        </div>
        {stripeConfigured && org?.stripeCustomerId ? <ManageBillingLink orgId={orgId} /> : null}
      </div>

      {checkout === 'success' ? (
        <Alert>
          <AlertTitle>Subscription started</AlertTitle>
          <AlertDescription>
            Stripe may take a few seconds to confirm — refresh if the status below hasn&apos;t
            updated yet.
          </AlertDescription>
        </Alert>
      ) : null}
      {checkout === 'cancelled' ? (
        <Alert>
          <AlertTitle>Checkout cancelled</AlertTitle>
          <AlertDescription>
            No changes were made. You can subscribe any time before the trial ends.
          </AlertDescription>
        </Alert>
      ) : null}

      {!stripeConfigured ? <StripeNotConfiguredPanel /> : null}

      {activeSites.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <h2 className="font-display text-lg font-semibold text-text-primary">
            No active sites yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-text-secondary">
            Add a site to start its 30-day trial — nothing to bill until you subscribe.
          </p>
        </div>
      ) : (
        <BillingTable orgId={orgId} rows={rows} stripeConfigured={stripeConfigured} />
      )}
    </div>
  );
}
