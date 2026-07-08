'use server';

import { z } from 'zod';
import { DEFAULT_ROLE_PERMISSIONS, type Role } from '@sitelog/core';
import {
  memberDoc,
  organisationDoc,
  rolePermissionsDoc,
  runOrgAuditedTransaction,
  userOrgDoc,
} from '@sitelog/firebase-adapter';
import { getSession } from '@/lib/session';
import { getCompositionRoot } from '@/lib/composition-root';
import { actionError, actionOk, type ActionResult } from '@/lib/action-result';

const inputSchema = z.object({ name: z.string().trim().min(2).max(200) });

export interface CreateOrganisationInput {
  name: string;
}

/**
 * ORG-2: creates the organisation, the caller's Owner membership, the
 * `rolePermissions` seed docs, and the `users/{uid}/orgs` mirror, all in
 * one Firestore transaction (matching the same write-path shape as every
 * other mutation, ARCHITECTURE.md §6) — plus an `organisation.created`
 * audit event on the new org's own audit chain, so the very first entry in
 * an org's history is never missing.
 */
export async function createOrganisation(
  input: CreateOrganisationInput,
): Promise<ActionResult<{ orgId: string }>> {
  const actor = await getSession();
  if (!actor) {
    return actionError('unauthenticated', 'Sign in to create an organisation.');
  }
  if (!actor.emailVerified) {
    return actionError(
      'email-not-verified',
      'Verify your email before creating an organisation (ORG-1).',
    );
  }

  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) {
    return actionError('invalid-input', 'Enter an organisation name of at least 2 characters.');
  }

  const { db, ids, auditedTransactionDeps } = getCompositionRoot();
  const orgId = ids.newId();
  const name = parsed.data.name;
  const now = new Date();

  const roles: Exclude<Role, 'owner'>[] = ['manager', 'staff', 'auditor'];

  const orgId_ = await runOrgAuditedTransaction(auditedTransactionDeps, orgId, async (tx) => {
    tx.set(organisationDoc(db, orgId), {
      id: orgId,
      name,
      billingContactUserId: actor.uid,
      createdAt: now,
      createdBy: actor.uid,
      stripeCustomerId: null,
    });

    tx.set(memberDoc(db, orgId, actor.uid), {
      orgId,
      userId: actor.uid,
      email: actor.email ?? '',
      role: 'owner',
      status: 'active',
      createdAt: now,
      invitedBy: actor.uid,
    });

    tx.set(userOrgDoc(db, actor.uid, orgId), { role: 'owner', orgName: name, siteCount: 0 });

    for (const role of roles) {
      tx.set(rolePermissionsDoc(db, orgId, role), {
        orgId,
        role,
        permissions: DEFAULT_ROLE_PERMISSIONS[role],
        updatedAt: now,
        updatedBy: actor.uid,
      });
    }

    return {
      result: orgId,
      event: {
        type: 'organisation.created',
        actor: { kind: 'user', id: actor.uid, name: actor.email ?? actor.uid },
        payload: { orgId, name },
        description: `${name} created`,
      },
    };
  });

  return actionOk({ orgId: orgId_ });
}
