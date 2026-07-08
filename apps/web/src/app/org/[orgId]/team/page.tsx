import type { Metadata } from 'next';
import {
  inviteFromFirestore,
  listPendingInvitesByOrg,
  type FirestoreInvite,
} from '@sitelog/firebase-adapter';
import { getCompositionRoot } from '@/lib/composition-root';
import { authorize } from '@/lib/authorize';
import { getSession } from '@/lib/session';
import { InviteForm } from '@/components/team/invite-form';
import { MembersTable } from '@/components/team/members-table';
import { PendingInvitesList } from '@/components/team/pending-invites-list';

export const metadata: Metadata = { title: 'Team — SiteLog' };

export default async function TeamPage({ params }: { params: Promise<{ orgId: string }> }) {
  const { orgId } = await params;
  const { memberships, db } = getCompositionRoot();
  const [members, canManageTeam, canManagePermissions, actor, invitesSnap] = await Promise.all([
    memberships.listByOrg(orgId),
    authorize(orgId, 'team.manage'),
    authorize(orgId, 'permissions.manage'),
    getSession(),
    listPendingInvitesByOrg(db, orgId),
  ]);
  const pendingInvites = invitesSnap.docs.map((doc) =>
    inviteFromFirestore(doc.data() as FirestoreInvite),
  );

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-2xl font-semibold text-text-primary">Team</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Who has access to this organisation, and what they can do.
        </p>
      </div>

      <MembersTable
        orgId={orgId}
        members={members}
        canChangeRoles={canManagePermissions.allowed}
        currentUserId={actor?.uid ?? null}
      />

      {pendingInvites.length > 0 ? <PendingInvitesList invites={pendingInvites} /> : null}

      {canManageTeam.allowed ? (
        <div className="max-w-md rounded-2xl border border-border bg-surface p-6">
          <h2 className="font-display text-lg font-semibold text-text-primary">Invite someone</h2>
          <p className="mt-1 text-sm text-text-secondary">
            No email delivery yet — you&apos;ll get a link to share directly (M1 limitation).
          </p>
          <div className="mt-4">
            <InviteForm orgId={orgId} />
          </div>
        </div>
      ) : null}
    </div>
  );
}
