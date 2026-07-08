'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { acceptInvite } from '@/actions/membership/acceptInvite';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function AcceptInviteAction({ token, orgId }: { token: string; orgId: string }) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setSubmitting(true);
    setError(null);
    const result = await acceptInvite({ token });
    if (!result.ok) {
      setError(result.error.message);
      setSubmitting(false);
      return;
    }
    router.push(`/org/${orgId}`);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button onClick={handleAccept} disabled={submitting}>
        {submitting ? 'Joining…' : 'Accept invite'}
      </Button>
    </div>
  );
}
