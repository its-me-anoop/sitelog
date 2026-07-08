'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { runOrgAuditedTransaction, inviteDoc } from '@sitelog/firebase-adapter';
import { authorize } from '@/lib/authorize';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { mapAuthFailure } from '@/lib/auth-failure';

const INVITE_TTL_MS = 14 * 24 * 60 * 60 * 1000;

const inputSchema = z.object({
  orgId: z.string().min(1),
  email: z.string().trim().email(),
  role: z.enum(['manager', 'staff', 'auditor']),
});

export type InviteMemberInput = z.infer<typeof inputSchema>;

/**
 * RBAC-5: invite by email with role selection (Owner can never be invited
 * directly — the schema above has no "owner" option). No email provider in
 * M1 (ARCHITECTURE.md is silent on transactional email; flagged as an M1
 * limitation) — the invite link is surfaced in the UI for manual sharing.
 */
export async function inviteMember(
  input: InviteMemberInput,
): Promise<ActionResult<{ inviteId: string; token: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Enter a valid email and role.');
  }

  const authResult = await authorize(parsed.data.orgId, 'team.manage');
  if (!authResult.allowed) {
    return mapAuthFailure(authResult.reason);
  }

  const { db, ids, auditedTransactionDeps } = getCompositionRoot();
  const inviteId = ids.newId();
  const token = ids.newId();
  const now = new Date();

  await runOrgAuditedTransaction(auditedTransactionDeps, parsed.data.orgId, async (tx) => {
    tx.set(inviteDoc(db, parsed.data.orgId, inviteId), {
      id: inviteId,
      orgId: parsed.data.orgId,
      email: parsed.data.email,
      role: parsed.data.role,
      token,
      status: 'pending',
      expiresAt: new Date(now.getTime() + INVITE_TTL_MS),
      createdAt: now,
      createdBy: authResult.actor.uid,
    });

    return {
      result: undefined,
      event: {
        type: 'user.invited',
        actor: {
          kind: 'user',
          id: authResult.actor.uid,
          name: authResult.actor.email ?? authResult.actor.uid,
        },
        payload: { inviteId, email: parsed.data.email, role: parsed.data.role },
        description: `${parsed.data.email} invited as ${parsed.data.role}`,
      },
    };
  });

  revalidatePath(`/org/${parsed.data.orgId}/team`);
  return actionOk({ inviteId, token });
}
