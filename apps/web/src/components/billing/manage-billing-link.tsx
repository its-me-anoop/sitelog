"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { openBillingPortal } from "@/actions/billing/openBillingPortal";

/** BIL-2: "Manage billing" — a server-generated Stripe customer portal
 * session, Owner-only (enforced in the action, not just by this button
 * only being rendered for owners — see `openBillingPortal.ts`). */
export function ManageBillingLink({ orgId }: { orgId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await openBillingPortal({ orgId });
      if (!result.ok) {
        setError(result.error.message);
        return;
      }
      window.location.href = result.data.url;
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button variant="outline" size="sm" disabled={pending} onClick={handleClick}>
        {pending ? "Opening…" : "Manage billing"}
      </Button>
      {error ? (
        <Alert variant="destructive" className="max-w-xs">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
