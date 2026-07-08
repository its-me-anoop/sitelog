import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/**
 * Mirrors `firebase-not-configured-panel.tsx`'s pattern: shown instead of a
 * crash whenever billing needs Stripe but no environment is configured yet
 * (task requirement — the billing page must still render and every other
 * flow keeps working with zero Stripe env vars set).
 */
export function StripeNotConfiguredPanel() {
  return (
    <Alert variant="destructive">
      <AlertTitle>Stripe is not configured</AlertTitle>
      <AlertDescription>
        <p>
          Subscribing and the billing portal need Stripe test-mode keys. Copy{' '}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">apps/web/.env.example</code> to{' '}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">apps/web/.env.local</code> and set{' '}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">STRIPE_SECRET_KEY</code>,{' '}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">STRIPE_PRICE_ID_MONTHLY</code> and{' '}
          <code className="rounded bg-muted px-1 py-0.5 text-xs">STRIPE_WEBHOOK_SECRET</code> from
          your Stripe dashboard (test mode).
        </p>
        <p className="mt-2">
          Sites still trial for 30 days with no card — this only affects converting a trial to a
          paid subscription.
        </p>
      </AlertDescription>
    </Alert>
  );
}
