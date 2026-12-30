import type { FinanceCollectionCapabilityId } from '../../common/capabilities/finance-collection.capabilities';
import { ErrorCode } from '../../common/errors/error-codes';
import { DomainException } from '../../common/errors/domain.exception';
import {
  FINANCE_COLLECTION_APPROVAL_LIST_A,
  FINANCE_COLLECTION_LIST_A,
} from './role-grant-module-adapters';
import {
  conflictingRoles,
  FINANCE_APPROVAL_CAPABILITIES,
  FIRST_SCHOOL_ROLES,
  heldListAOperationIds,
  LIST_A_OPERATION_IDS,
  LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER,
  listAOperationsWithoutHolder,
  ROLE_CAPABILITIES,
  rolesHolding,
  STAFF_ASSIST_OPERATION_IDS,
} from './first-school-role.catalogue';
import { assertNoDuplicateOrDutyConflict } from './role-grant-rules.helper';
import {
  grantStoreFake,
  NOW,
  SCHOOL_A,
  seedGrant,
  STAFF,
  TENANT_A,
} from './role-grants.spec-helper';

/** The eight rows LB-05 named and LB-06-K14 approved on top of the 46 profile rows. */
const OWNER_ADDED_ROWS = [
  'BP-PAYMENT-REVERSAL-001',
  'BP-FEE-POLICY-DRAFT-001',
  'BP-FEE-POLICY-PUBLISH-001',
  'BP-LEARNER-ONBOARD-001',
  'BP-LEARNER-ONBOARD-BATCH-001',
  'BP-IDENTITY-MFA-001',
  'BP-SESSION-ELEVATE-001',
  'BP-CRASH-EVENT-001',
] as const;

/**
 * Profile row 55 (O-3 in OWNER_DECISIONS_2026-11-07-K14.md; ID by delegated
 * decision 1 in ERRATA-2026-11-25.md), appended after the eight rows.
 */
const PROFILE_ROW_55 = 'BP-ENROLMENT-BATCH-001';

function baseCapability(capability: string): string {
  return capability.replace(/:APPROVE$/, '');
}

describe('LB-06-K14 operation set reconciliation (E12)', () => {
  it('LB-06-K14: LIST_A_OPERATION_IDS is the 55-row set, 46 profile rows, the eight owner-added rows, then row 55', () => {
    // K14-EXTRACT.md:59 names 46 + 8 = 54 rows; OWNER_DECISIONS_2026-10-07.md:171
    // repeats it. O-3 (OWNER_DECISIONS_2026-11-07-K14.md:13) splits onboarding
    // into 55 rows with a separate enrolment batch row.
    expect(LIST_A_OPERATION_IDS).toHaveLength(55);
    expect(new Set(LIST_A_OPERATION_IDS).size).toBe(55);
    expect(LIST_A_OPERATION_IDS.slice(0, 46)).toEqual(
      expect.arrayContaining([
        'BP-TENANT-PROVISION-001',
        'BP-FEE-ITEM-001',
        'BP-OPS-SIGNAL-001',
      ]),
    );
    expect(LIST_A_OPERATION_IDS.slice(46)).toEqual([
      ...OWNER_ADDED_ROWS,
      PROFILE_ROW_55,
    ]);
  });

  it('LB-06-K14: no role capability is granted twice or outside list A', () => {
    expect(Array.from(FIRST_SCHOOL_ROLES).length).toBeGreaterThan(0);
    for (const role of FIRST_SCHOOL_ROLES) {
      const caps = ROLE_CAPABILITIES[role];
      expect(new Set(caps).size).toBe(caps.length);
      for (const cap of caps) {
        // INV-AUTHZ-154: the only ids outside list A are the pinned staff-assist set.
        expect([
          ...LIST_A_OPERATION_IDS,
          ...STAFF_ASSIST_OPERATION_IDS,
        ]).toContain(baseCapability(cap));
        if (cap.endsWith(':APPROVE')) {
          expect(FINANCE_APPROVAL_CAPABILITIES).toContain(cap);
        }
      }
    }
  });

  it('LB-06-K14: every list A row has a holder except the pinned ceremony/system-effect rows', () => {
    expect(listAOperationsWithoutHolder()).toHaveLength(
      LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER.length,
    );
    expect([...listAOperationsWithoutHolder()].sort()).toEqual(
      [...LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER].sort(),
    );
    // 55 rows - 10 ceremonies/system effects = 45 rows some role may hold.
    expect(heldListAOperationIds()).toHaveLength(45);
    for (const id of LIST_A_OPERATIONS_WITHOUT_ROLE_HOLDER) {
      expect(LIST_A_OPERATION_IDS).toContain(id);
      expect(rolesHolding(id)).toEqual([]);
    }
  });

  it('INV-AUTHZ-154: the staff-assist set is closed, outside list A, and held by the school administrator only', () => {
    expect([...STAFF_ASSIST_OPERATION_IDS]).toEqual([
      'BP-IDENTITY-RECOVERY-ASSIST-001',
      'BP-INVITATION-REISSUE-001',
    ]);
    for (const id of STAFF_ASSIST_OPERATION_IDS) {
      expect(LIST_A_OPERATION_IDS).not.toContain(id);
      expect(rolesHolding(id)).toEqual(['school_administrator']);
    }
    expect(LIST_A_OPERATION_IDS).toHaveLength(55);
  });

  it('LB-06-F01: only the school administrator holds the two onboarding rows', () => {
    for (const id of [
      'BP-LEARNER-ONBOARD-001',
      'BP-LEARNER-ONBOARD-BATCH-001',
    ]) {
      expect(rolesHolding(id)).toEqual(['school_administrator']);
    }
  });

  it('O-3 row 55: only the school administrator holds the enrolment batch row, distinct from row 51', () => {
    expect(rolesHolding(PROFILE_ROW_55)).toEqual(['school_administrator']);
    expect(PROFILE_ROW_55).not.toBe('BP-LEARNER-ONBOARD-BATCH-001');
  });

  it('LB-06-F06: the finance preparer drafts and a different finance approver publishes', () => {
    expect(rolesHolding('BP-FEE-POLICY-DRAFT-001')).toEqual([
      'finance_preparer',
    ]);
    expect(rolesHolding('BP-FEE-POLICY-PUBLISH-001')).toEqual([
      'finance_approver',
    ]);
    expect(ROLE_CAPABILITIES.finance_preparer).not.toContain(
      'BP-FEE-POLICY-PUBLISH-001',
    );
    expect(ROLE_CAPABILITIES.finance_approver).not.toContain(
      'BP-FEE-POLICY-DRAFT-001',
    );
  });

  it('LB-06-F04: a reversal is recorded by the preparer and approved under the separate APPROVE duty', () => {
    expect(rolesHolding('BP-PAYMENT-REVERSAL-001')).toEqual([
      'finance_preparer',
    ]);
    expect(rolesHolding('BP-PAYMENT-REVERSAL-001:APPROVE')).toEqual([
      'finance_approver',
    ]);
    expect(ROLE_CAPABILITIES.finance_preparer).not.toContain(
      'BP-PAYMENT-REVERSAL-001:APPROVE',
    );
  });

  it('LB-06-F04 / LB-06-F06: one principal cannot hold the preparer and approver duties of publish or reversal', () => {
    expect(conflictingRoles('finance_preparer')).toEqual(['finance_approver']);
    expect(conflictingRoles('finance_approver')).toEqual(['finance_preparer']);
    // No role carries both sides of either transition.
    for (const role of FIRST_SCHOOL_ROLES) {
      const caps = ROLE_CAPABILITIES[role] as readonly string[];
      for (const [prepare, approve] of [
        ['BP-FEE-POLICY-DRAFT-001', 'BP-FEE-POLICY-PUBLISH-001'],
        ['BP-PAYMENT-REVERSAL-001', 'BP-PAYMENT-REVERSAL-001:APPROVE'],
      ]) {
        expect(caps.includes(prepare) && caps.includes(approve)).toBe(false);
      }
    }
  });
});

describe('LB-06-F04 separation of duties at grant time', () => {
  it('LB-06-F04: a principal holding finance_preparer cannot be granted finance_approver at the same school', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'finance_preparer',
      granted_by: '2b000000-0000-4000-8000-00000000002b',
    });
    await expect(
      assertNoDuplicateOrDutyConflict(db as never, {
        tenantId: TENANT_A,
        organizationId: SCHOOL_A,
        principalId: STAFF,
        role: 'finance_approver',
        now: NOW,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    } satisfies Partial<DomainException>);
  });
});

describe('E4 finance-collection list A capability map', () => {
  it('LB-06-F06 / LB-06-F04: every enabled finance capability resolves to exactly one list A id', () => {
    const entries = Object.entries(FINANCE_COLLECTION_LIST_A) as [
      string,
      string,
    ][];
    const operations = entries.map(([, operation]) => operation);
    expect(new Set(operations).size).toBe(operations.length);
    for (const [capability, operation] of entries) {
      expect(LIST_A_OPERATION_IDS).toContain(operation);
      expect(typeof capability).toBe('string');
    }
    expect(FINANCE_COLLECTION_LIST_A['finance.fee.publish']).toBe(
      'BP-FEE-POLICY-PUBLISH-001',
    );
    expect(FINANCE_COLLECTION_LIST_A['finance.reversal.record']).toBe(
      'BP-PAYMENT-REVERSAL-001',
    );
  });

  it('LB-06-F04: the reversal APPROVE duty resolves to the APPROVE capability of the same list A row', () => {
    const entries = Object.entries(FINANCE_COLLECTION_APPROVAL_LIST_A) as [
      string,
      string,
    ][];
    expect(entries).toEqual([
      ['finance.reversal.record', 'BP-PAYMENT-REVERSAL-001:APPROVE'],
    ]);
    for (const [capability, approval] of entries) {
      expect(
        FINANCE_COLLECTION_LIST_A[capability as FinanceCollectionCapabilityId],
      ).toBe(baseCapability(approval));
      expect(FINANCE_APPROVAL_CAPABILITIES).toContain(approval);
      expect(rolesHolding(approval)).not.toEqual(
        rolesHolding(baseCapability(approval)),
      );
    }
  });
});
