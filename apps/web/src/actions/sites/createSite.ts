'use server';

import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { Timestamp } from 'firebase-admin/firestore';
import { createSite as createSiteAggregate, isValidWorkingDays } from '@sitelog/core';
import { runSiteAuditedTransaction, siteDoc, siteToFirestore } from '@sitelog/firebase-adapter';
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
  name: z.string().trim().min(2).max(200),
  address: addressSchema,
  timezone: z.string().min(1),
  workingDays: z.array(z.number().int().min(1).max(7)).min(1),
  bankHolidayRegion: z.enum(['england-and-wales', 'none']),
});

export type CreateSiteInput = z.infer<typeof inputSchema>;

/**
 * ORG-2 + ARCHITECTURE.md §6's write path: authorize → mutate → audit
 * append, all in one transaction. `sites.manage` is the M1 permission key
 * (core's `PermissionKey` union) gating this action.
 */
export async function createSite(
  input: CreateSiteInput,
): Promise<ActionResult<{ siteId: string }>> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Check the site details and try again.');
  }
  if (!isValidWorkingDays(parsed.data.workingDays)) {
    return actionError('invalid-input', 'Select at least one working day.');
  }

  const authResult = await authorize(parsed.data.orgId, 'sites.manage');
  if (!authResult.allowed) {
    return mapAuthFailure(authResult.reason);
  }

  const { db, ids, auditedTransactionDeps } = getCompositionRoot();
  const siteId = ids.newId();
  const now = new Date();

  const site = createSiteAggregate({
    id: siteId,
    orgId: parsed.data.orgId,
    name: parsed.data.name,
    address: parsed.data.address,
    createdBy: authResult.actor.uid,
    createdAt: now,
    timezone: parsed.data.timezone,
    workingDays: parsed.data.workingDays,
    bankHolidayRegion: parsed.data.bankHolidayRegion,
  });

  await runSiteAuditedTransaction(auditedTransactionDeps, parsed.data.orgId, siteId, async (tx) => {
    const billing = {
      stripeCustomerId: null,
      stripeSubscriptionId: null,
      status: 'trialing' as const,
      trialEndsAt: Timestamp.fromMillis(now.getTime() + 30 * 24 * 60 * 60 * 1000),
      currentPeriodEnd: null,
    };
    tx.set(siteDoc(db, parsed.data.orgId, siteId), siteToFirestore(site, billing));

    return {
      result: undefined,
      event: {
        type: 'site.created',
        actor: {
          kind: 'user',
          id: authResult.actor.uid,
          name: authResult.actor.email ?? authResult.actor.uid,
        },
        payload: { siteId, name: site.name },
        description: `Site "${site.name}" created`,
      },
    };
  });

  revalidatePath(`/org/${parsed.data.orgId}/sites`);
  return actionOk({ siteId });
}
