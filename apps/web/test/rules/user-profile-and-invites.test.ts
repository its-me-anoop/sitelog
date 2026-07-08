import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { createTestEnvironment, seedInvite, seedOrg, seedUserProfile } from './support/setup';

/**
 * `users/{uid}` (+ the ADR-2 `users/{uid}/orgs/{orgId}` mirror) is
 * self-only, and `invites/{inviteId}` is unreadable by any client per
 * firestore.rules's own doc comment (the opaque `token` field means there
 * is no legitimate client read case at all — acceptance always goes
 * through the `acceptInvite` server action with the token from the URL).
 */
describe('users/{uid} self-only + invites unreadable by clients', () => {
  let testEnv: RulesTestEnvironment;
  const orgId = 'org-1';

  beforeAll(async () => {
    testEnv = await createTestEnvironment();
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedUserProfile(testEnv, { uid: 'alice' });
    await seedUserProfile(testEnv, { uid: 'bob' });
    await seedOrg(testEnv, { orgId, members: [{ uid: 'alice', role: 'owner' }] });
    await seedInvite(testEnv, {
      orgId,
      inviteId: 'inv-1',
      email: 'invitee@example.com',
      token: 'tok-1',
    });
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      await setDoc(doc(db, 'users', 'alice', 'orgs', orgId), {
        role: 'owner',
        orgName: 'Test Org',
        siteCount: 0,
      });
    });
  });

  it('lets a user read their own profile document', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertSucceeds(getDoc(doc(alice, 'users', 'alice')));
  });

  it("denies a user reading another user's profile document", async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'users', 'bob')));
  });

  it("denies an org-mate reading another user's profile, even sharing an org", async () => {
    await seedOrg(testEnv, {
      orgId: 'org-2',
      members: [
        { uid: 'bob', role: 'owner' },
        { uid: 'alice', role: 'manager' },
      ],
    });

    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'users', 'bob')));
  });

  it('lets a user read their own org-membership mirror', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertSucceeds(getDoc(doc(alice, 'users', 'alice', 'orgs', orgId)));
  });

  it("denies a user reading another user's org-membership mirror", async () => {
    const bob = testEnv.authenticatedContext('bob').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(bob, 'users', 'alice', 'orgs', orgId)));
  });

  it('denies the org Owner reading an invite document, even for their own org', async () => {
    const alice = testEnv.authenticatedContext('alice').firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(alice, 'organisations', orgId, 'invites', 'inv-1')));
  });

  it('denies an unauthenticated caller reading an invite by its known id', async () => {
    const anon = testEnv.unauthenticatedContext().firestore() as unknown as Firestore;

    await assertFails(getDoc(doc(anon, 'organisations', orgId, 'invites', 'inv-1')));
  });
});
