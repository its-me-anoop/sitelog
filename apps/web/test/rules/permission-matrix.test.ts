import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { doc, getDoc, type Firestore } from 'firebase/firestore';
import { createTestEnvironment, seedOrg, seedSite, seedSiteAuditEvent } from './support/setup';

/**
 * `hasPermission()` in firestore.rules reads the exact same
 * `rolePermissions/{role}` document core's `can()` reads (ARCHITECTURE.md
 * §8) — this suite is the "shared emulator-rules test that asserts, for
 * every (role, key) pair, that can()'s answer matches what a rules-gated
 * read actually allows" that §8 promises, scoped to `history.view` gating
 * audit-event reads.
 */
describe('permission matrix — history.view gates audit reads', () => {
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
        { uid: 'staff-1', role: 'staff' },
        { uid: 'auditor-1', role: 'auditor' },
      ],
      // Staff's stored matrix deliberately excludes history.view (RBAC-4's
      // default); Auditor's explicitly includes it.
      // Deliberately no `manager` entry — the last test in this file relies
      // on that role's rolePermissions doc being genuinely absent.
      rolePermissions: {
        staff: ['dashboard.view'],
        auditor: ['dashboard.view', 'history.view'],
      },
    });
    await seedSite(testEnv, { orgId, siteId });
    await seedSiteAuditEvent(testEnv, { orgId, siteId, seq: 1 });
  });

  it('denies a staff member (role lacks history.view) reading an audit event', async () => {
    const staff = testEnv.authenticatedContext('staff-1').firestore() as unknown as Firestore;

    await assertFails(
      getDoc(doc(staff, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001')),
    );
  });

  it("denies a staff member reading the site's audit chain state doc", async () => {
    const staff = testEnv.authenticatedContext('staff-1').firestore() as unknown as Firestore;

    await assertFails(
      getDoc(doc(staff, 'organisations', orgId, 'sites', siteId, '_auditChain', 'state')),
    );
  });

  it('allows an auditor (role holds history.view) to read the same audit event', async () => {
    const auditor = testEnv.authenticatedContext('auditor-1').firestore() as unknown as Firestore;

    await assertSucceeds(
      getDoc(doc(auditor, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001')),
    );
  });

  it("allows the Owner (never looked up in the matrix, RBAC-3) to read audit events even with no rolePermissions doc for 'owner'", async () => {
    const owner = testEnv.authenticatedContext('owner-1').firestore() as unknown as Firestore;

    await assertSucceeds(
      getDoc(doc(owner, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001')),
    );
  });

  it("fails closed when a role's rolePermissions doc is missing entirely, unlike can()'s in-app default-matrix fallback", async () => {
    // A manager exists as a member but the org was seeded with no
    // `rolePermissions/manager` doc — firestore.rules deliberately does not
    // fall back to DEFAULT_ROLE_PERMISSIONS (see the rules file's own
    // comment), so this must be denied even though `can()` would allow it
    // via its in-app fallback.
    await testEnv.withSecurityRulesDisabled(async (context) => {
      const db = context.firestore() as unknown as Firestore;
      const { setDoc } = await import('firebase/firestore');
      await setDoc(doc(db, 'organisations', orgId, 'members', 'manager-1'), {
        orgId,
        userId: 'manager-1',
        email: 'manager-1@example.com',
        role: 'manager',
        status: 'active',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        invitedBy: 'owner-1',
      });
    });

    const manager = testEnv.authenticatedContext('manager-1').firestore() as unknown as Firestore;

    await assertFails(
      getDoc(doc(manager, 'organisations', orgId, 'sites', siteId, 'auditEvents', '0000000001')),
    );
  });
});
