'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { isSignInWithEmailLink, signInWithEmailLink } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { MAGIC_LINK_EMAIL_STORAGE_KEY } from '@/app/(auth)/login/login-form';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

type Status = 'checking' | 'needs-email' | 'completing' | 'error' | 'invalid-link';

/** Completes email-link ("magic link") sign-in — this powers the
 * notification deep-link mechanism reused in later milestones. Magic-link
 * sign-in is inherently email-verified (possession of the email proves
 * ownership), so no /verify-email gate applies here (ARCHITECTURE.md §5). */
export function MagicLinkCompletion() {
  const router = useRouter();
  const [status, setStatus] = useState<Status>('checking');
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Wrapped in an async IIFE so every `setState` call happens after a
    // microtask tick, not synchronously in the effect body.
    void (async () => {
      const auth = getFirebaseAuth();
      if (!isSignInWithEmailLink(auth, window.location.href)) {
        setStatus('invalid-link');
        return;
      }
      const storedEmail = window.localStorage.getItem(MAGIC_LINK_EMAIL_STORAGE_KEY);
      if (storedEmail) {
        await complete(storedEmail);
      } else {
        setStatus('needs-email');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function complete(emailToUse: string) {
    setStatus('completing');
    setError(null);
    try {
      const auth = getFirebaseAuth();
      const credential = await signInWithEmailLink(auth, emailToUse, window.location.href);
      window.localStorage.removeItem(MAGIC_LINK_EMAIL_STORAGE_KEY);
      const idToken = await credential.user.getIdToken();
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!response.ok) {
        throw new Error('session-failed');
      }
      router.push('/onboarding');
      router.refresh();
    } catch {
      setStatus('error');
      setError(
        'That sign-in link is invalid or has expired. Request a new one from the login page.',
      );
    }
  }

  if (status === 'invalid-link') {
    return (
      <Alert variant="destructive" className="w-full max-w-sm">
        <AlertDescription>
          This isn&apos;t a valid sign-in link. Request a new one from the login page.
        </AlertDescription>
      </Alert>
    );
  }

  if (status === 'needs-email') {
    return (
      <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
        <h1 className="font-display text-xl font-semibold text-text-primary">Confirm your email</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Finish signing in on this device by confirming the email address the link was sent to.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void complete(email);
          }}
          className="mt-4 flex flex-col gap-3"
        >
          <Label htmlFor="confirm-email">Email</Label>
          <Input
            id="confirm-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <Button type="submit">Continue</Button>
        </form>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm text-center">
      {error ? (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : (
        <p className="text-sm text-text-secondary">Signing you in…</p>
      )}
    </div>
  );
}
