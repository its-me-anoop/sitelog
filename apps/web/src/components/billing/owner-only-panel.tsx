import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/**
 * BIL-2: billing access is Owner-only, gated by `role === "owner"` directly
 * rather than an editable `PermissionKey` (ARCHITECTURE.md §8) — this is
 * the UI-side of that same decision, a clear 403 rather than a hidden nav
 * item that leaves a non-Owner wondering why the page is blank.
 */
export function OwnerOnlyPanel() {
  return (
    <div className="max-w-lg">
      <Alert variant="destructive">
        <AlertTitle>Owners only</AlertTitle>
        <AlertDescription>
          Billing is managed by your organisation&apos;s Owner. Ask them to make a change, or to add
          you as an Owner if you believe this is a mistake.
        </AlertDescription>
      </Alert>
    </div>
  );
}
