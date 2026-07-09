'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { signInWithEmailAndPassword, sendSignInLinkToEmail } from 'firebase/auth';
import { getFirebaseAuth } from '@/lib/firebase-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';

/** ORG-1: both email/password and passwordless magic-link sign-in, from
 * launch. The magic-link mechanism is the same one notification deep links
 * will reuse later (ARCHITECTURE.md task brief). */
export const MAGIC_LINK_EMAIL_STORAGE_KEY = 'sitelog:magicLinkEmail';

type Mode = 'password' | 'magic-link';

export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>('password');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkSent, setLinkSent] = useState(false);

  async function completeSession(idToken: string) {
    const response = await fetch('/api/auth/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken }),
    });
    if (!response.ok) {
      throw new Error('session-failed');
    }
  }

  async function handlePasswordSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const auth = getFirebaseAuth();
      const credential = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await credential.user.getIdToken();
      await completeSession(idToken);
      router.push(credential.user.emailVerified ? '/onboarding' : '/verify-email');
      router.refresh();
    } catch (err) {
      setError(mapLoginError(err));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleMagicLinkSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const auth = getFirebaseAuth();
      const redirectUrl = `${window.location.origin}/magic-link`;
      await sendSignInLinkToEmail(auth, email, { url: redirectUrl, handleCodeInApp: true });
      window.localStorage.setItem(MAGIC_LINK_EMAIL_STORAGE_KEY, email);
      setLinkSent(true);
    } catch (err) {
      setError(mapLoginError(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Sign in</h1>

      <div
        className="mt-4 inline-flex rounded-lg border border-border p-1"
        role="tablist"
        aria-label="Sign-in method"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'password'}
          onClick={() => setMode('password')}
          className={`rounded-md px-3 py-1 text-sm font-medium ${mode === 'password' ? 'bg-brand-100 text-brand-700' : 'text-text-secondary'}`}
        >
          Password
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'magic-link'}
          onClick={() => setMode('magic-link')}
          className={`rounded-md px-3 py-1 text-sm font-medium ${mode === 'magic-link' ? 'bg-brand-100 text-brand-700' : 'text-text-secondary'}`}
        >
          Email link
        </button>
      </div>

      {error ? (
        <Alert variant="destructive" className="mt-4">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : null}

      {mode === 'password' ? (
        <form onSubmit={handlePasswordSubmit} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-email">Email</Label>
            <Input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-password">Password</Label>
            <Input
              id="login-password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting} className="mt-2">
            {submitting ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      ) : linkSent ? (
        <Alert className="mt-6">
          <AlertDescription>
            Check your inbox — click the link we sent to {email} to finish signing in.
          </AlertDescription>
        </Alert>
      ) : (
        <form onSubmit={handleMagicLinkSubmit} className="mt-6 flex flex-col gap-4" noValidate>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="login-magic-email">Email</Label>
            <Input
              id="login-magic-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <Button type="submit" disabled={submitting} className="mt-2">
            {submitting ? 'Sending…' : 'Send sign-in link'}
          </Button>
        </form>
      )}

      <p className="mt-6 text-sm text-text-secondary">
        New to SiteLog?{' '}
        <Link href="/signup" className="font-medium text-brand-600 underline underline-offset-4">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export function mapLoginError(err: unknown): string {
  const code = (err as { code?: string })?.code;
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.';
    case 'auth/invalid-email':
      return 'Enter a valid email address.';
    case 'auth/too-many-requests':
      return 'Too many attempts — try again in a few minutes.';
    default:
      return 'Something went wrong signing you in. Please try again.';
  }
}
