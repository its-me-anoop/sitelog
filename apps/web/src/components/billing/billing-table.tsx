'use client';

import { useState, useTransition } from 'react';
import type { BillingStatus } from '@sitelog/core';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { billingStatusBadgeVariant, billingStatusLabel } from '@/lib/billing-status-display';
import { startCheckout } from '@/actions/billing/startCheckout';

export interface BillingSiteRow {
  siteId: string;
  siteName: string;
  effectiveStatus: BillingStatus;
  trialDaysLeft: number | null;
  hasSubscription: boolean;
}

/**
 * BIL-1/BIL-2's billing table: one row per active site with its trial/
 * subscription status and a per-site "Subscribe" action. Retired sites are
 * excluded by the page (a retired site has nothing to bill).
 */
export function BillingTable({
  orgId,
  rows,
  stripeConfigured,
}: {
  orgId: string;
  rows: BillingSiteRow[];
  stripeConfigured: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [checkingOutSiteId, setCheckingOutSiteId] = useState<string | null>(null);

  function handleSubscribe(siteId: string) {
    setError(null);
    setCheckingOutSiteId(siteId);
    startTransition(async () => {
      const result = await startCheckout({ orgId, siteId });
      if (!result.ok) {
        setError(result.error.message);
        setCheckingOutSiteId(null);
        return;
      }
      window.location.href = result.data.url;
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <div className="rounded-2xl border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Site</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.siteId}>
                <TableCell className="font-medium text-text-primary">{row.siteName}</TableCell>
                <TableCell>
                  <div className="flex items-center gap-2">
                    <Badge variant={billingStatusBadgeVariant(row.effectiveStatus)}>
                      {billingStatusLabel(row.effectiveStatus)}
                    </Badge>
                    {row.effectiveStatus === 'trialing' && row.trialDaysLeft !== null ? (
                      <span className="text-xs text-text-secondary">
                        {row.trialDaysLeft} day{row.trialDaysLeft === 1 ? '' : 's'} left
                      </span>
                    ) : null}
                  </div>
                </TableCell>
                <TableCell className="text-right">
                  {!row.hasSubscription ? (
                    <Button
                      size="sm"
                      disabled={!stripeConfigured || (pending && checkingOutSiteId === row.siteId)}
                      onClick={() => handleSubscribe(row.siteId)}
                    >
                      {pending && checkingOutSiteId === row.siteId ? 'Redirecting…' : 'Subscribe'}
                    </Button>
                  ) : (
                    <span className="text-xs text-text-secondary">Subscribed</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
