import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/**
 * Shown instead of crashing whenever a page needs Firebase but no project
 * is configured yet (task requirement: the app must build and the landing
 * page must keep working with zero env vars set). Dev-facing guidance, not
 * a generic error page — it names the exact file and steps to fix it.
 */
export function FirebaseNotConfiguredPanel({
  adminConfigured,
  clientConfigured,
}: {
  adminConfigured: boolean;
  clientConfigured: boolean;
}) {
  return (
    <div className="mx-auto w-full max-w-lg">
      <Alert variant="destructive">
        <AlertTitle>Firebase is not configured</AlertTitle>
        <AlertDescription>
          <p>
            This page needs a Firebase project to work. Copy{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">apps/web/.env.example</code> to{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">apps/web/.env.local</code> and
            fill in your project&apos;s values, or point{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">FIRESTORE_EMULATOR_HOST</code> /{' '}
            <code className="rounded bg-muted px-1 py-0.5 text-xs">
              FIREBASE_AUTH_EMULATOR_HOST
            </code>{' '}
            at a running emulator.
          </p>
          <ul className="mt-3 list-inside list-disc space-y-1">
            <li>
              Client SDK config (
              <code className="rounded bg-muted px-1 py-0.5 text-xs">NEXT_PUBLIC_FIREBASE_*</code>):{' '}
              {clientConfigured ? 'configured' : 'missing'}
            </li>
            <li>
              Admin SDK config (
              <code className="rounded bg-muted px-1 py-0.5 text-xs">FIREBASE_SERVICE_ACCOUNT</code>{' '}
              or{' '}
              <code className="rounded bg-muted px-1 py-0.5 text-xs">
                GOOGLE_APPLICATION_CREDENTIALS
              </code>
              ): {adminConfigured ? 'configured' : 'missing'}
            </li>
          </ul>
        </AlertDescription>
      </Alert>
    </div>
  );
}
