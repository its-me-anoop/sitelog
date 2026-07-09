'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createUserWithEmailAndPassword, sendEmailVerification } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

/** ORG-1: email+password signup, then a verification email — organisation
 * creation is blocked server-side until the email is verified (see
 * /onboarding and actions/organisations/createOrganisation.ts). */
export function SignupForm() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<SignupErrorInfo | null>(null);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const auth = getFirebaseAuth();
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(credential.user);

      const idToken = await credential.user.getIdToken();
      const response = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      });
      if (!response.ok) {
        throw new Error('Could not start your session. Please try signing in.');
      }

      router.push('/verify-email');
    } catch (err) {
      setError(mapSignupError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Create your account</h1>
      <p className="mt-1 text-sm text-text-secondary">Start your 30-day trial. No card required.</p>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4" noValidate>
        {error ? (
          <Alert variant="destructive">
            <AlertDescription>
              {error.kind === 'email-in-use' ? (
                <>
                  That email already has an account — <Link href="/login">sign in instead</Link>.
                </>
              ) : (
                error.text
              )}
            </AlertDescription>
          </Alert>
        ) : null}

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="signup-email">Work email</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <Label htmlFor="signup-password">Password</Label>
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </div>

        <Button type="submit" disabled={submitting} className="mt-2">
          {submitting ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="mt-6 text-sm text-text-secondary">
        Already have an account?{' '}
        <Link href="/login" className="font-medium text-brand-600 underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}

/**
 * Signup errors, classified rather than pre-rendered: `email-in-use` is a
 * distinct case because the UI offers a link to /login for it, not just
 * text — see the `AlertDescription` branch above.
 */
export type SignupErrorInfo = { kind: 'email-in-use' } | { kind: 'message'; text: string };

export function mapSignupError(err: unknown): SignupErrorInfo {
  const code = (err as { code?: string })?.code;
  switch (code) {
    case 'auth/email-already-in-use':
      return { kind: 'email-in-use' };
    case 'auth/weak-password':
      return { kind: 'message', text: 'Choose a password with at least 8 characters.' };
    case 'auth/invalid-email':
      return { kind: 'message', text: 'Enter a valid email address.' };
    default:
      return {
        kind: 'message',
        text: 'Something went wrong creating your account. Please try again.',
      };
  }
}
