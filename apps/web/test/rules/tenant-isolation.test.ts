import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { createTestEnvironment, seedOrg, seedSite, seedSiteAuditEvent } from './support/setup';

/**
 * ARCHITECTURE.md §10 / firestore.rules's top-of-file access model: a
 * member of org A can never read org B's documents, even with a known/
 * guessed id, and a non-member is denied everything — every `match` block
 * re-derives membership from the *current* `orgId` path segment rather than
 * trusting anything client-supplied.
 */
describe('tenant isolation', () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    testEnv = await createTestEnvironment();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedOrg(testEnv, {
      orgId: 'org-a',
      members: [{ uid: 'alice', role: 'owner' }],
      rolePermissions: {
        manager: ['dashboard.view', 'history.view'],
        staff: ['dashboard.view'],
        auditor: ['dashboard.view', 'history.view'],
      },
    });
    await seedOrg(testEnv, {
      orgId: 'org-b',
      members: [{ uid: 'bob', role: 'owner' }],
      rolePermissions: {
        manager: ['dashboard.view', 'history.view'],
        staff: ['dashboard.view'],
        auditor: ['dashboard.view', 'history.view'],
      },
    });
    await seedSite(testEnv, { orgId: 'org-b', siteId: 'site-b1' });
    await seedSiteAuditEvent(testEnv, { orgId: 'org-b', siteId: 'site-b1', seq: 1 });
  });

  it("denies a member of org A reading org B's organisation document", async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'organisations', 'org-b')));
  });

  it("denies a member of org A reading org B's member document, by guessed id", async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'organisations', 'org-b', 'members', 'bob')));
  });

  it("denies a member of org A reading org B's site document, by guessed id", async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'organisations', 'org-b', 'sites', 'site-b1')));
  });

  it("denies a member of org A reading org B's audit events, by guessed id", async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(
      getDoc(doc(alice, 'organisations', 'org-b', 'sites', 'site-b1', 'auditEvents', '0000000001')),
    );
  });

  it("allows a member of org B to read org B's own site", async () => {
    const bob = testEnv.authenticatedContext('bob').firestore() as unknown as Firestore;

    await assertSucceeds(getDoc(doc(bob, 'organisations', 'org-b', 'sites', 'site-b1')));
  });

  it("denies a completely unauthenticated caller reading any org's data", async () => {
    const anon = testEnv.unauthenticatedContext().firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(anon, 'organisations', 'org-b')));
  });

  it('denies a signed-in user who is a member of neither org (non-member denied everything)', async () => {
    const stranger = testEnv.authenticatedContext('stranger').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(stranger, 'organisations', 'org-a')));
    await assertFails(getDoc(doc(stranger, 'organisations', 'org-b')));
  });
});
