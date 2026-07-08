'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { sendEmailVerification } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

export function VerifyEmailActions() {
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'resending' | 'resent' | 'checking' | 'error'>(
    'idle',
  );
  const [error, setError] = useState<string | null>(null);

  async function handleResend() {
    setStatus('resending');
    setError(null);
    try {
      const auth = getFirebaseAuth();
      if (!auth.currentUser) {
        throw new Error('no-user');
      }
      await sendEmailVerification(auth.currentUser);
      setStatus('resent');
    } catch {
      setStatus('error');
      setError("Couldn't resend the email. Try signing in again.");
    }
  }

  async function handleContinue() {
    setStatus('checking');
    setError(null);
    try {
      const auth = getFirebaseAuth();
      if (!auth.currentUser) {
        throw new Error('no-user');
      }
      await auth.currentUser.reload();
      const idToken = await auth.currentUser.getIdToken(true);
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!response.ok) {
        throw new Error('session-refresh-failed');
      }
      router.push('/onboarding');
      router.refresh();
    } catch {
      setStatus('error');
      setError('Still not verified. Open the link in the email we sent, then try again.');
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-3">
      {status === 'resent' ? (
        <Alert>
          <AlertDescription>Verification email resent.</AlertDescription>
        </Alert>
      ) : null}
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}
      <Button onClick={handleContinue} disabled={status === 'checking'}>
        {status === 'checking' ? 'Checking…' : "I've verified my email"}
      </Button>
      <Button variant="outline" onClick={handleResend} disabled={status === 'resending'}>
        {status === 'resending' ? 'Resending…' : 'Resend verification email'}
      </Button>
    </div>
  );
}
