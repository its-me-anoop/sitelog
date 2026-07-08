'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { isValidWorkingDays } from '@sitelog/core';
import {
  runSiteAuditedTransaction,
  siteDoc,
  siteToFirestore,
  siteFromFirestore,
  type FirestoreSite,
} from '@sitelog/firebase-adapter';
import { authorize } from '@/lib/authorize';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';
import { mapAuthFailure } from '@/lib/auth-failure';

const addressSchema = z.object({
  line1: z.string().trim().min(1),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(1),
  postcode: z.string().trim().min(1),
  country: z.string().trim().min(1),
});

const inputSchema = z.object({
  orgId: z.string().min(1),
  siteId: z.string().min(1),
  name: z.string().trim().min(2).max(200),
  address: addressSchema,
  timezone: z.string().min(1),
  workingDays: z.array(z.number().int().min(1).max(7)).min(1),
  bankHolidayRegion: z.enum(['england-and-wales', 'none']),
});

export type UpdateSiteInput = z.infer<typeof inputSchema>;

export async function updateSite(
  input: UpdateSiteInput,
): Promise<ActionResult<{ siteId: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Check the site details and try again.');
  }
  if (!isValidWorkingDays(parsed.data.workingDays)) {
    return actionError('invalid-input', 'Select at least one working day.');
  }
  const workingDays = parsed.data.workingDays;

  const authResult = await authorize(parsed.data.orgId, 'sites.manage', {
    siteId: parsed.data.siteId,
  });
  if (!authResult.allowed) {
    return mapAuthFailure(authResult.reason);
  }

  const { db, auditedTransactionDeps } = getCompositionRoot();
  const ref = siteDoc(db, parsed.data.orgId, parsed.data.siteId);

  const existingSnap = await ref.get();
  if (!existingSnap.exists) {
    return actionError('not-found', 'That site no longer exists.');
  }
  const existing = siteFromFirestore(existingSnap.data() as FirestoreSite);

  await runSiteAuditedTransaction(
    auditedTransactionDeps,
    parsed.data.orgId,
    parsed.data.siteId,
    async (tx) => {
      const snap = await tx.get(ref);
      const current = siteFromFirestore(snap.data() as FirestoreSite);
      const updated = {
        ...current,
        name: parsed.data.name,
        address: parsed.data.address,
        timezone: parsed.data.timezone,
        workingDays,
        bankHolidayRegion: parsed.data.bankHolidayRegion,
      };
      tx.set(ref, siteToFirestore(updated, (snap.data() as FirestoreSite).billing));

      return {
        result: undefined,
        event: {
          type: 'site.updated',
          actor: {
            kind: 'user',
            id: authResult.actor.uid,
            name: authResult.actor.email ?? authResult.actor.uid,
          },
          payload: { siteId: parsed.data.siteId, name: updated.name },
          description: `Site "${existing.name}" updated`,
        },
      };
    },
  );

  revalidatePath(`/org/${parsed.data.orgId}/sites`);
  revalidatePath(`/org/${parsed.data.orgId}/sites/${parsed.data.siteId}`);
  return actionOk({ siteId: parsed.data.siteId });
}
