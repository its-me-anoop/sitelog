'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import {
  runSiteAuditedTransaction,
  siteDoc,
  siteFromFirestore,
  siteToFirestore,
  type FirestoreSite,
} from '@sitelog/firebase-adapter';
import { authorize } from '@/lib/authorize';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { mapAuthFailure } from '@/lib/auth-failure';

const inputSchema = z.object({ orgId: z.string().min(1), siteId: z.string().min(1) });

/** Soft delete (`retired` flag + `retiredAt`, never a hard delete — the
 * audit trail must survive a retired site). */
export async function retireSite(
  input: z.infer<typeof inputSchema>,
): Promise<ActionResult<{ siteId: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Invalid request.');
  }

  const authResult = await authorize(parsed.data.orgId, 'sites.manage', {
    siteId: parsed.data.siteId,
  });
  if (!authResult.allowed) {
    return mapAuthFailure(authResult.reason);
  }

  const { db, auditedTransactionDeps } = getCompositionRoot();
  const ref = siteDoc(db, parsed.data.orgId, parsed.data.siteId);
  const snap = await ref.get();
  if (!snap.exists) {
    return actionError('not-found', 'That site no longer exists.');
  }
  const existing = siteFromFirestore(snap.data() as FirestoreSite);
  if (existing.retired) {
    return actionOk({ siteId: parsed.data.siteId });
  }

  await runSiteAuditedTransaction(
    auditedTransactionDeps,
    parsed.data.orgId,
    parsed.data.siteId,
    async (tx, _chainState, timestamp) => {
      const current = await tx.get(ref);
      const site = siteFromFirestore(current.data() as FirestoreSite);
      const retired = { ...site, retired: true, retiredAt: timestamp };
      tx.set(ref, siteToFirestore(retired, (current.data() as FirestoreSite).billing));

      return {
        result: undefined,
        event: {
          type: 'site.retired',
          actor: {
            kind: 'user',
            id: authResult.actor.uid,
            name: authResult.actor.email ?? authResult.actor.uid,
          },
          payload: { siteId: parsed.data.siteId, name: site.name },
          description: `Site "${site.name}" retired`,
        },
      };
    },
  );

  revalidatePath(`/org/${parsed.data.orgId}/sites`);
  return actionOk({ siteId: parsed.data.siteId });
}
