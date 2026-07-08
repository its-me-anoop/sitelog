import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { VerifyEmailActions } from './verify-email-actions';

export const metadata: Metadata = { title: 'Verify your email — SiteLog' };

export default async function VerifyEmailPage() {
  const actor = await getSession();
  if (!actor) {
    redirect('/login');
  }
  if (actor.emailVerified) {
    redirect('/onboarding');
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-8">
      <h1 className="font-display text-2xl font-semibold text-text-primary">Verify your email</h1>
      <p className="mt-2 text-sm text-text-secondary">
        We sent a verification link to{' '}
        <span className="font-medium text-text-primary">{actor.email}</span>. Open it, then come
        back here — organisation creation is blocked until your email is confirmed (ORG-1).
      </p>
      <VerifyEmailActions />
    </div>
  );
}
