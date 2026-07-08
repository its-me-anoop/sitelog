import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import { createTestEnvironment, seedInvite, seedOrg, seedSite } from './support/setup';

/**
 * firestore.rules's headline invariant: "There is no role, including
 * Owner, for which a client SDK write is ever permitted" on
 * sites/members/invites/rolePermissions/organisations — every M1 mutation
 * goes through a Server Action using the Admin SDK (ARCHITECTURE.md §6),
 * which bypasses rules entirely; these rules exist purely as
 * defense-in-depth and as the future enforcement layer once M2 adds direct
 * client reads.
 */
describe('client writes are denied on every collection, even for the Owner', () => {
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
      members: [{ uid: 'owner-1', role: 'owner' }],
      rolePermissions: { manager: ['dashboard.view'], staff: [], auditor: [] },
    });
    await seedSite(testEnv, { orgId, siteId });
    await seedInvite(testEnv, {
      orgId,
      inviteId: 'inv-1',
      email: 'invitee@example.com',
      token: 'tok-1',
    });
  });

  it('denies the Owner creating a new site directly', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'sites', 'new-site'), {
        id: 'new-site',
        orgId,
        name: 'Forged site',
        status: 'active',
      }),
    );
  });

  it('denies the Owner updating the existing site directly', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      updateDoc(doc(owner, 'organisations', orgId, 'sites', siteId), { name: 'Renamed by client' }),
    );
  });

  it('denies the Owner writing a member document directly (e.g. self-promoting another uid)', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'members', 'attacker'), {
        orgId,
        userId: 'attacker',
        email: 'attacker@example.com',
        role: 'owner',
        status: 'active',
        createdAt: new Date(),
        invitedBy: 'owner-1',
      }),
    );
  });

  it('denies the Owner writing an invite document directly', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'invites', 'forged-invite'), {
        orgId,
        email: 'self@example.com',
        role: 'owner',
        token: 'forged',
        status: 'pending',
        expiresAt: new Date(),
        createdAt: new Date(),
        createdBy: 'owner-1',
      }),
    );
  });

  it('denies the Owner rewriting rolePermissions directly (self-granting permissions.manage to another role)', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(
      setDoc(doc(owner, 'organisations', orgId, 'rolePermissions', 'staff'), {
        orgId,
        role: 'staff',
        permissions: ['permissions.manage', 'team.manage'],
        updatedAt: new Date(),
        updatedBy: 'owner-1',
      }),
    );
  });

  it('denies the Owner writing the organisation document directly', async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertFails(updateDoc(doc(owner, 'organisations', orgId), { name: 'Renamed by client' }));
  });
});
