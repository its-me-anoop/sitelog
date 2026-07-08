import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { createTestEnvironment, seedOrg, seedSite, seedSiteAuditEvent } from './support/setup';

/**
 * AUD-4 / firestore.rules: audit events and chain-state docs are
 * `write: if false` unconditionally — no role, including Owner, can
 * create/update/delete them from a client SDK. The Admin SDK write path
 * (`runSiteAuditedTransaction`/`runOrgAuditedTransaction`) bypasses rules
 * entirely, so this is defense-in-depth, not the only enforcement layer —
 * but it must hold regardless of role.
 */
describe('audit write-protection (AUD-4)', () => {
  let testEnv: RulesTestEnvironment;
  const orgId = 'org-1';
  const siteId = 'site-1';

  beforeAll(async () => {
    testEnv = await createTestEnvironment();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrg(testEnv, {
      orgId,
      members: [
        { uid: 'owner-1', role: 'owner' },
        { uid: 'manager-1', role: 'manager' },
      ],
      rolePermissions: { manager: ['dashboard.view', 'history.view'], staff: [], auditor: [] },
    });
    await seedSite(testEnv, { orgId, siteId });
    await seedSiteAuditEvent(testEnv, { orgId, siteId, seq: 1 });
  });

  it('denies the Owner creating a new site audit event', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000002'), {
        seq: 2,
        type: 'site.updated',
        actor: { kind: 'user', id: 'owner-1', name: 'Owner' },
        payload: {},
        prevHash: 'deadbeef',
        hash: 'forged',
        timestamp: new Date(),
        description: 'forged entry',
      }),
    );
  });

  it('denies the Owner updating an existing audit event (rewriting history)', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      updateDoc(doc(owner, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001'), {
        description: 'tampered description',
      }),
    );
  });

  it('denies the Owner deleting an audit event', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      deleteDoc(doc(owner, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001')),
    );
  });

  it("denies a manager writing the site's audit chain state (forging the sequence counter)", async () => {
    const manager = testEnv.authenticatedContext('manager-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(manager, 'organisations', orgId, 'sites', siteId, '_auditChain', 'state'), {
        lastSeq: 999,
        lastHash: 'forged',
      }),
    );
  });

  it('denies any authenticated member writing the org-level audit chain', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, '_auditChain', 'state'), {
        lastSeq: 1,
        lastHash: 'forged',
      }),
    );
  });

  it('denies any authenticated member writing an org-level audit event', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'auditEvents', '0000000001'), {
        seq: 1,
        type: 'auth.login',
        actor: { kind: 'user', id: 'owner-1', name: 'Owner' },
        payload: {},
        prevHash: null,
        hash: 'forged',
        timestamp: new Date(),
        description: 'forged login',
      }),
    );
  });
});
