import { describe, expect, it } from 'vitest';
import {
  can,
  DEFAULT_ROLE_PERMISSIONS,
  type BillingStatus,
  type PermissionContext,
  type PermissionKey,
  type Role,
  type RolePermissionsMatrix,
} from '../../src/policy/permissions.js';

const ALL_KEYS: PermissionKey[] = [
  'dashboard.view',
  'checks.log',
  'checks.amend',
  'schedules.manage',
  'history.view',
  'packs.export',
  'team.view',
  'team.manage',
  'permissions.manage',
  'sites.manage',
];

const ROLES: Role[] = ['owner', 'manager', 'staff', 'auditor'];

const EMPTY_MATRIX: RolePermissionsMatrix = { manager: [], staff: [], auditor: [] };

function ctx(role: Role, overrides: Partial<PermissionContext> = {}): PermissionContext {
  return {
    role,
    matrix: DEFAULT_ROLE_PERMISSIONS,
    billingStatus: 'active',
    ...overrides,
  };
}

// RBAC-4's default matrix, transcribed directly from PRD §5.2 so this test
// fails if either the PRD table or the implementation drifts.
const EXPECTED_DEFAULT_MATRIX: Record<Role, Record<PermissionKey, boolean>> = {
  owner: {
    'dashboard.view': true,
    'checks.log': true,
    'checks.amend': true,
    'schedules.manage': true,
    'history.view': true,
    'packs.export': true,
    'team.view': true,
    'team.manage': true,
    'permissions.manage': true,
    'sites.manage': true,
  },
  manager: {
    'dashboard.view': true,
    'checks.log': true,
    'checks.amend': true,
    'schedules.manage': true,
    'history.view': true,
    'packs.export': true,
    'team.view': true,
    'team.manage': true,
    'permissions.manage': false,
    'sites.manage': true, // M1 addition: sites.manage defaults to Owner+Manager.
  },
  staff: {
    'dashboard.view': true,
    'checks.log': true,
    'checks.amend': false,
    'schedules.manage': false,
    'history.view': false,
    'packs.export': false,
    'team.view': false,
    'team.manage': false,
    'permissions.manage': false,
    'sites.manage': false,
  },
  auditor: {
    'dashboard.view': true,
    'checks.log': false,
    'checks.amend': false,
    'schedules.manage': false,
    'history.view': true,
    'packs.export': false,
    'team.view': false,
    'team.manage': false,
    'permissions.manage': false,
    'sites.manage': false,
  },
};

describe('can() — default matrix, exhaustive over 4 roles x 10 keys', () => {
  for (const role of ROLES) {
    for (const key of ALL_KEYS) {
      const expected = EXPECTED_DEFAULT_MATRIX[role][key];
      it(`${role} ${expected ? 'can' : 'cannot'} ${key}`, () => {
        expect(can(ctx(role), key)).toBe(expected);
      });
    }
  }
});

describe('can() — Owner irreducibility (RBAC-3)', () => {
  it('Owner has every permission even against an empty stored matrix', () => {
    for (const key of ALL_KEYS) {
      expect(can(ctx('owner', { matrix: EMPTY_MATRIX }), key)).toBe(true);
    }
  });

  it('Owner has every permission even against a matrix that strips other roles down to nothing', () => {
    const strippedMatrix: RolePermissionsMatrix = {
      manager: [],
      staff: [],
      auditor: [],
    };
    for (const key of ALL_KEYS) {
      expect(can(ctx('owner', { matrix: strippedMatrix }), key)).toBe(true);
    }
  });

  it('a non-owner role is NOT irreducible: an empty matrix denies everything for Manager', () => {
    for (const key of ALL_KEYS) {
      expect(can(ctx('manager', { matrix: EMPTY_MATRIX }), key)).toBe(false);
    }
  });
});

describe('can() — trial/billing read-only enforcement (BIL-1)', () => {
  const readOnlyStatuses: BillingStatus[] = ['trial_expired', 'past_due', 'canceled'];
  const writeKeys: PermissionKey[] = [
    'checks.log',
    'checks.amend',
    'schedules.manage',
    'packs.export',
    'team.manage',
    'permissions.manage',
    'sites.manage',
  ];
  const readOnlyAllowedKeys: PermissionKey[] = ['dashboard.view', 'history.view'];

  for (const billingStatus of readOnlyStatuses) {
    it(`${billingStatus}: write permissions are denied even for Owner`, () => {
      for (const key of writeKeys) {
        expect(can(ctx('owner', { billingStatus }), key)).toBe(false);
      }
    });

    it(`${billingStatus}: write permissions are denied for Manager who otherwise has them by default`, () => {
      for (const key of writeKeys) {
        expect(can(ctx('manager', { billingStatus }), key)).toBe(false);
      }
    });

    it(`${billingStatus}: read-only permissions remain granted`, () => {
      for (const key of readOnlyAllowedKeys) {
        expect(can(ctx('owner', { billingStatus }), key)).toBe(true);
      }
    });
  }

  it('trialing (still within trial) is not read-only: full default matrix applies', () => {
    for (const key of ALL_KEYS) {
      expect(can(ctx('manager', { billingStatus: 'trialing' }), key)).toBe(
        EXPECTED_DEFAULT_MATRIX.manager[key],
      );
    }
  });

  it('active billing is not read-only: full default matrix applies', () => {
    for (const key of ALL_KEYS) {
      expect(can(ctx('staff', { billingStatus: 'active' }), key)).toBe(
        EXPECTED_DEFAULT_MATRIX.staff[key],
      );
    }
  });
});

describe('can() — custom stored matrix overrides the default', () => {
  it('a custom matrix granting Staff schedules.manage is honoured', () => {
    const customMatrix: RolePermissionsMatrix = {
      manager: DEFAULT_ROLE_PERMISSIONS.manager,
      staff: ['dashboard.view', 'checks.log', 'schedules.manage'],
      auditor: DEFAULT_ROLE_PERMISSIONS.auditor,
    };

    expect(can(ctx('staff', { matrix: customMatrix }), 'schedules.manage')).toBe(true);
  });

  it('a custom matrix revoking Manager checks.amend is honoured', () => {
    const customMatrix: RolePermissionsMatrix = {
      manager: DEFAULT_ROLE_PERMISSIONS.manager.filter((k) => k !== 'checks.amend'),
      staff: DEFAULT_ROLE_PERMISSIONS.staff,
      auditor: DEFAULT_ROLE_PERMISSIONS.auditor,
    };

    expect(can(ctx('manager', { matrix: customMatrix }), 'checks.amend')).toBe(false);
  });
});
