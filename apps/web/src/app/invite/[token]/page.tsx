import type { Metadata } from 'next';
import Link from 'next/link';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { isInviteExpired } from '@/lib/invites';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AcceptInviteAction } from './accept-invite-action';

export const metadata: Metadata = { title: 'Accept invite — SiteLog' };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const { invites } = getCompositionRoot();
  const invite = await invites.getByToken(token);

  if (!invite || invite.status !== 'pending' || isInviteExpired(invite)) {
    return (
      <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
        <Alert variant="destructive">
          <AlertTitle>Invite not available</AlertTitle>
          <AlertDescription>
            This invite link is invalid, has already been used, or has expired.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const actor = await getSession();

  return (
    <div className="mx-auto flex min-h-full max-w-md flex-col justify-center px-6 py-16">
      <div className="rounded-2xl border border-border bg-surface p-8">
        <h1 className="font-display text-2xl font-semibold text-text-primary">
          You&apos;re invited
        </h1>
        <p className="mt-2 text-sm text-text-secondary">
          Join as <span className="font-medium text-text-primary">{invite.role}</span> using{' '}
          <span className="font-medium text-text-primary">{invite.email}</span>.
        </p>

        {!actor ? (
          <div className="mt-6 flex gap-3">
            <Button render={<Link href={`/login?next=/invite/${token}`}>Sign in</Link>} />
            <Button
              variant="outline"
              render={<Link href={`/signup?next=/invite/${token}`}>Create account</Link>}
            />
          </div>
        ) : actor.email?.toLowerCase() !== invite.email.toLowerCase() ? (
          <Alert variant="destructive" className="mt-6">
            <AlertDescription>
              You&apos;re signed in as {actor.email}. Sign out and sign in as {invite.email} to
              accept this invite.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="mt-6">
            <AcceptInviteAction token={token} orgId={invite.orgId} />
          </div>
        )}
      </div>
    </div>
  );
}
