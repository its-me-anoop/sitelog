import { redirect } from 'next/navigation';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { SessionReissuer } from '@/components/session-reissuer';
import { AppNav } from '@/components/app-nav';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

/**
 * The authenticated app shell (task item 6). Org context lives in the URL,
 * never implicit session state (ARCHITECTURE.md §5) — every page under
 * here re-derives the actor's membership for *this* `orgId` rather than
 * trusting anything cached from a previous request.
 */
export default async function OrgLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  const actor = await getSession();
  if (!actor) {
    redirect(`/login?next=/org/${orgId}`);
  }

  const { organisations, memberships } = getCompositionRoot();
  const [org, membership] = await Promise.all([
    organisations.getById(orgId),
    memberships.getByUser(orgId, actor.uid),
  ]);

  if (!org || !membership) {
    return (
      <div className="mx-auto max-w-lg px-6 py-16">
        <Alert variant="destructive">
          <AlertTitle>No access</AlertTitle>
          <AlertDescription>
            You&apos;re not a member of this organisation, or it doesn&apos;t exist.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="flex min-h-full flex-col">
      <SessionReissuer />
      <AppNav orgId={orgId} orgName={org.name} role={membership.role} email={actor.email} />
      <main className="flex-1 px-6 py-8">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>
    </div>
  );
}
