"use server";

import { z } from "zod";
import { revalidatePath } from "next/cache";
import { runOrgAuditedTransaction, inviteDoc, memberDoc, userOrgDoc, organisationDoc } from "@sitelog/firebase-adapter";
import { getSession } from "@/lib/session";
import { getCompositionRoot } from "@/lib/composition-root";
import { actionError, actionOk, type ActionResult } from "@/lib/action-result";
import { isInviteExpired } from "@/lib/invites";

const inputSchema = z.object({ token: z.string().min(1) });

/**
 * Invite acceptance is deliberately minimal in M1 (no email delivery yet —
 * the invite link is shared manually, see inviteMember.ts): a signed-in
 * user whose email matches the invite creates their membership and mirror,
 * and the invite is marked accepted. Audited as `user.role_changed` (core's
 * `AuditEventType` union has no literal "invite accepted" event — this is
 * the closest existing type, since acceptance is what actually grants the
 * role; see this task's final summary for the same call made elsewhere).
 */
export async function acceptInvite(input: z.infer<typeof inputSchema>): Promise<ActionResult<{ orgId: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError("invalid-input", "Invalid invite link.");
  }

  const actor = await getSession();
  if (!actor) {
    return actionError("unauthenticated", "Sign in with the invited email address to accept.");
  }

  const { db, invites, memberships, auditedTransactionDeps } = getCompositionRoot();
  const invite = await invites.getByToken(parsed.data.token);
  if (!invite) {
    return actionError("not-found", "That invite link is invalid.");
  }
  if (invite.status !== "pending") {
    return actionError("invalid-input", "That invite has already been used or revoked.");
  }
  if (isInviteExpired(invite)) {
    return actionError("invalid-input", "That invite has expired. Ask an admin to send a new one.");
  }
  if (actor.email?.toLowerCase() !== invite.email.toLowerCase()) {
    return actionError("forbidden", `This invite was sent to ${invite.email}. Sign in with that address to accept it.`);
  }

  const existing = await memberships.getByUser(invite.orgId, actor.uid);
  if (existing) {
    return actionOk({ orgId: invite.orgId });
  }

  const orgSnap = await organisationDoc(db, invite.orgId).get();
  const orgName = orgSnap.exists ? ((orgSnap.data() as { name: string }).name ?? "") : "";
  const now = new Date();

  await runOrgAuditedTransaction(auditedTransactionDeps, invite.orgId, async (tx) => {
    tx.set(memberDoc(db, invite.orgId, actor.uid), {
      orgId: invite.orgId,
      userId: actor.uid,
      email: actor.email ?? invite.email,
      role: invite.role,
      status: "active",
      createdAt: now,
      invitedBy: invite.createdBy,
    });
    tx.set(userOrgDoc(db, actor.uid, invite.orgId), { role: invite.role, orgName, siteCount: 0 });
    tx.set(inviteDoc(db, invite.orgId, invite.id), { ...invite, status: "accepted" });

    return {
      result: undefined,
      event: {
        type: "user.role_changed",
        actor: { kind: "user", id: actor.uid, name: actor.email ?? actor.uid },
        payload: { userId: actor.uid, newRole: invite.role, viaInviteId: invite.id },
        description: `${actor.email} accepted an invite as ${invite.role}`,
      },
    };
  });

  revalidatePath(`/org/${invite.orgId}/team`);
  return actionOk({ orgId: invite.orgId });
}
