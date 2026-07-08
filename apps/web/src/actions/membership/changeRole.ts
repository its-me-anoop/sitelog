'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { runOrgAuditedTransaction, memberDoc, userOrgDoc } from '@sitelog/firebase-adapter';
import { authorize } from '@/lib/authorize';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { mapAuthFailure } from '@/lib/auth-failure';
import { revokeSessions } from '@/lib/session';

const inputSchema = z.object({
  orgId: z.string().min(1),
  userId: z.string().min(1),
  newRole: z.enum(['manager', 'staff', 'auditor']),
});

export type ChangeRoleInput = z.infer<typeof inputSchema>;

/**
 * RBAC-3/RBAC-5: Owner-guarded by `permissions.manage`; the Owner's own
 * role can never be changed (there is deliberately no "owner" option in
 * the input schema, and this also rejects a request that targets the
 * current Owner even if one were somehow submitted, preventing lock-out).
 * Role changes are security-sensitive, so the target's sessions are
 * revoked (ARCHITECTURE.md §5) — their next request re-derives permissions
 * from the new role.
 */
export async function changeRole(
  input: ChangeRoleInput,
): Promise<ActionResult<{ userId: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Invalid request.');
  }

  const authResult = await authorize(parsed.data.orgId, 'permissions.manage');
  if (!authResult.allowed) {
    return mapAuthFailure(authResult.reason);
  }

  const { db, auditedTransactionDeps } = getCompositionRoot();

  // Signals an in-transaction re-check failed. The target member is read via
  // `tx.get` INSIDE the transaction so (a) a concurrent membership mutation
  // triggers Firestore's optimistic-concurrency retry instead of being
  // silently overwritten last-write-wins, and (b) a transaction retry (e.g.
  // contention on the shared audit chain-state doc) re-reads fresh data
  // rather than reusing a stale pre-transaction snapshot.
  class ChangeRoleAbortedError extends Error {
    constructor(public readonly code: 'not-found' | 'owner-role-immutable') {
      super(code);
    }
  }

  try {
    await runOrgAuditedTransaction(auditedTransactionDeps, parsed.data.orgId, async (tx) => {
      const targetRef = memberDoc(db, parsed.data.orgId, parsed.data.userId);
      const targetSnap = await tx.get(targetRef);
      if (!targetSnap.exists) {
        throw new ChangeRoleAbortedError('not-found');
      }
      const target = targetSnap.data() as { role: string; email: string; createdAt: unknown };
      if (target.role === 'owner') {
        throw new ChangeRoleAbortedError('owner-role-immutable');
      }

      tx.set(targetRef, { ...target, role: parsed.data.newRole });
      tx.set(
        userOrgDoc(db, parsed.data.userId, parsed.data.orgId),
        { role: parsed.data.newRole },
        { merge: true },
      );

      return {
        result: undefined,
        event: {
          type: 'permission.changed',
          actor: {
            kind: 'user',
            id: authResult.actor.uid,
            name: authResult.actor.email ?? authResult.actor.uid,
          },
          payload: {
            userId: parsed.data.userId,
            previousRole: target.role,
            newRole: parsed.data.newRole,
          },
          description: `${target.email}'s role changed from ${target.role} to ${parsed.data.newRole}`,
        },
      };
    });
  } catch (error) {
    if (error instanceof ChangeRoleAbortedError) {
      return error.code === 'not-found'
        ? actionError('not-found', 'That member no longer exists.')
        : actionError('owner-role-immutable', "The Owner's role can't be changed.");
    }
    throw error;
  }

  await revokeSessions(parsed.data.userId).catch(() => undefined);

  revalidatePath(`/org/${parsed.data.orgId}/team`);
  return actionOk({ userId: parsed.data.userId });
}
