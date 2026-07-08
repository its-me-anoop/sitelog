import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, type Firestore } from 'firebase/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));

/** Repo root's `firestore.rules` — the exact file `firebase.json` deploys
 * to the emulator and CI's `rules-emulator` job exercises, per
 * ARCHITECTURE.md §10 ("the real rules suite"). Never a copy. */
const RULES_PATH = resolve(__dirname, '../../../../../firestore.rules');

export const PROJECT_ID = 'demo-sitelog';

export async function createTestEnvironment(): Promise<RulesTestEnvironment> {
  return initializeTestEnvironment({
    projectId: PROJECT_ID,
    firestore: {
      rules: readFileSync(RULES_PATH, 'utf8'),
      host: 'localhost',
      port: 8080,
    },
  });
}

// ---------------------------------------------------------------------------
// Fixture seeding — shapes MUST match what @sitelog/firebase-adapter's
// converters actually write (packages/firebase-adapter/src/converters.ts +
// collections.ts), not a hand-guessed shape, or these tests would pass
// against rules that reject production's real documents.
// ---------------------------------------------------------------------------

export interface FixtureMember {
  uid: string;
  role: 'owner' | 'manager' | 'staff' | 'auditor';
  email?: string;
}

export interface FixtureOrg {
  orgId: string;
  name?: string;
  members: FixtureMember[];
  /** `rolePermissions/{role}` docs — owner is implicit and never stored,
   * matching RBAC-3 / createOrganisation.ts. */
  rolePermissions?: Partial<Record<'manager' | 'staff' | 'auditor', string[]>>;
}

/** Seeds an organisation + its members + rolePermissions docs, bypassing
 * rules (`withSecurityRulesDisabled`) exactly like production's
 * `createOrganisation` server action would via the Admin SDK — these tests
 * assert what a signed-in *client* can read/write afterwards, not whether
 * seeding itself is allowed. */
export async function seedOrg(testEnv: RulesTestEnvironment, fixture: FixtureOrg): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'organisations', fixture.orgId), {
      id: fixture.orgId,
      name: fixture.name ?? 'Test Org',
      billingContactUserId: fixture.members[0]?.uid ?? 'owner-1',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      createdBy: fixture.members[0]?.uid ?? 'owner-1',
      stripeCustomerId: null,
    });

    for (const member of fixture.members) {
      await setDoc(doc(db, 'organisations', fixture.orgId, 'members', member.uid), {
        orgId: fixture.orgId,
        userId: member.uid,
        email: member.email ?? `${member.uid}@example.com`,
        role: member.role,
        status: 'active',
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        invitedBy: fixture.members[0]?.uid ?? 'owner-1',
      });
    }

    for (const [role, permissions] of Object.entries(fixture.rolePermissions ?? {})) {
      await setDoc(doc(db, 'organisations', fixture.orgId, 'rolePermissions', role), {
        orgId: fixture.orgId,
        role,
        permissions,
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedBy: fixture.members[0]?.uid ?? 'owner-1',
      });
    }
  });
}

export interface FixtureSite {
  orgId: string;
  siteId: string;
  name?: string;
}

export async function seedSite(testEnv: RulesTestEnvironment, fixture: FixtureSite): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'organisations', fixture.orgId, 'sites', fixture.siteId), {
      id: fixture.siteId,
      orgId: fixture.orgId,
      name: fixture.name ?? 'Test Site',
      address: { line1: '1 High St', city: 'London', postcode: 'E1 1AA', country: 'UK' },
      timezone: 'Europe/London',
      workingDays: [1, 2, 3, 4, 5],
      bankHolidayRegion: 'england-and-wales',
      bankHolidayOverrides: [],
      closures: [],
      status: 'active',
      retiredAt: null,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      createdBy: 'owner-1',
      billing: {
        stripeCustomerId: null,
        stripeSubscriptionId: null,
        status: 'active',
        trialEndsAt: new Date('2099-01-01T00:00:00.000Z'),
        currentPeriodEnd: null,
      },
    });
  });
}

export async function seedSiteAuditEvent(
  testEnv: RulesTestEnvironment,
  fixture: { orgId: string; siteId: string; seq: number },
): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    const paddedSeq = String(fixture.seq).padStart(10, '0');
    await setDoc(
      doc(db, 'organisations', fixture.orgId, 'sites', fixture.siteId, 'auditEvents', paddedSeq),
      {
        seq: fixture.seq,
        type: 'site.created',
        actor: { kind: 'user', id: 'owner-1', name: 'Owner' },
        payload: { siteId: fixture.siteId },
        prevHash: null,
        hash: 'deadbeef',
        timestamp: new Date('2026-01-01T00:00:00.000Z'),
        description: 'Site created',
      },
    );
    await setDoc(
      doc(db, 'organisations', fixture.orgId, 'sites', fixture.siteId, '_auditChain', 'state'),
      {
        lastSeq: fixture.seq,
        lastHash: 'deadbeef',
      },
    );
  });
}

export async function seedInvite(
  testEnv: RulesTestEnvironment,
  fixture: { orgId: string; inviteId: string; email: string; token: string },
): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'organisations', fixture.orgId, 'invites', fixture.inviteId), {
      orgId: fixture.orgId,
      email: fixture.email,
      role: 'staff',
      token: fixture.token,
      status: 'pending',
      expiresAt: new Date('2099-01-01T00:00:00.000Z'),
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      createdBy: 'owner-1',
    });
  });
}

export async function seedUserProfile(
  testEnv: RulesTestEnvironment,
  fixture: { uid: string; email?: string },
): Promise<void> {
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore;
    await setDoc(doc(db, 'users', fixture.uid), {
      email: fixture.email ?? `${fixture.uid}@example.com`,
      displayName: fixture.uid,
      emailVerified: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });
}
