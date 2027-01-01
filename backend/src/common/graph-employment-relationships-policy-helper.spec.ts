import {
  attributeMatchOutcome,
  decideEmploymentTerms,
  decideLinkage,
  exitCancellable,
  exitFencingDue,
  hireEffects,
  HR_FAMILY_STATUS,
  managerMayReadPartition,
  PAYROLL_FAMILY_STATUS,
  payrollFamilyEnabled,
  periodsOverlap,
  projectEmployment,
} from './graph-employment-relationships-policy-helper';
import {
  EMPLOYMENT_WITHHELD_OPERATIONS,
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_CAPABILITY_GRANTS,
  employmentCapabilityGranted,
  partitionReadCapability,
  STAFF_DATA_PARTITIONS,
} from './capabilities/employment-relationships.capabilities';

const d = (s: string) => new Date(`${s}T00:00:00.000Z`);

describe('EmploymentRelationships policy helper', () => {
  it('BP-BLUEPRINT-0216-AC-001 an hr staff record or subscription cannot enable payroll', () => {
    expect(HR_FAMILY_STATUS).toBe('UNAPPROVED');
    expect(PAYROLL_FAMILY_STATUS).toBe('UNAPPROVED');
    for (const hrStaffRecordExists of [true, false]) {
      for (const subscriptionMentionsPayroll of [true, false]) {
        for (const payrollProfileRowApproved of [true, false]) {
          expect(
            payrollFamilyEnabled({
              hrStaffRecordExists,
              subscriptionMentionsPayroll,
              payrollProfileRowApproved,
            }),
          ).toBe(false);
        }
      }
    }
  });

  it('BP-EMPLOYMENT-ACCOUNT-BOUNDARY-AC-001 hire a staff member without creating roles', () => {
    const effects = hireEffects('teacher');
    expect(effects.grantsCreated).toHaveLength(0);
    expect(effects.sessionsCreated).toHaveLength(0);
    expect(effects.proposedRole).toBe('teacher');

    const at = d('2027-01-31');
    expect(
      exitFencingDue({ state: 'scheduled', effective_at: at }, d('2027-01-30')),
    ).toBe(false);
    expect(exitFencingDue({ state: 'scheduled', effective_at: at }, at)).toBe(
      true,
    );
    expect(
      exitFencingDue({ state: 'cancelled', effective_at: at }, d('2027-02-01')),
    ).toBe(false);
    expect(
      exitCancellable(
        { state: 'scheduled', effective_at: at },
        d('2027-01-30'),
      ),
    ).toBe(true);
    expect(exitCancellable({ state: 'scheduled', effective_at: at }, at)).toBe(
      false,
    );
    expect(
      exitCancellable({ state: 'effected', effective_at: at }, d('2027-01-01')),
    ).toBe(false);
  });

  it('BP-EMPLOYMENT-DATA-PURPOSE-AC-001 an ordinary manager reads assignment/contact fields', () => {
    const record = {
      id: 'e1',
      organization_id: 'o1',
      status: 'active',
      assignments: [{ kind: 'class' }],
      contact: { work_email: 'x' },
      health: { note: 'secret' },
      bank_tax: { account: '123' },
      safeguarding: { check: 'y' },
      conduct: { grievance: 'z' },
    };
    const projected = projectEmployment(record, new Set(['contact']));
    expect(Object.keys(projected).sort()).toEqual(
      ['assignments', 'contact', 'id', 'organization_id', 'status'].sort(),
    );
    expect(projectEmployment(record, new Set())).not.toHaveProperty('contact');
    for (const p of [
      'health',
      'bank_tax',
      'safeguarding',
      'conduct',
      'identity',
    ] as const) {
      expect(managerMayReadPartition(p)).toBe(false);
    }
    expect(managerMayReadPartition('contact')).toBe(true);
    // Each partition has its own capability and none is granted by default.
    const caps = STAFF_DATA_PARTITIONS.map(partitionReadCapability);
    expect(new Set(caps).size).toBe(STAFF_DATA_PARTITIONS.length);
    expect(EMPLOYMENT_CAPABILITY_GRANTS.size).toBe(0);
    for (const cap of caps) {
      expect(
        employmentCapabilityGranted(cap, ['admin', 'owner', 'principal']),
      ).toBe(false);
    }
  });

  it('BP-EMPLOYMENT-IDENTITY-LINK-AC-001 recruit two applicants sharing email/name/government identifier', () => {
    const outcome = attributeMatchOutcome(['email', 'name', 'government_id']);
    expect(outcome.possibleDuplicate).toBe(true);
    expect(outcome.merges).toHaveLength(0);
    expect(outcome.accountsCreated).toHaveLength(0);
    expect(outcome.payeesCreated).toHaveLength(0);
    expect(outcome.bankDestinationsCreated).toHaveLength(0);

    expect(
      decideLinkage({ proofRef: null, requestedBy: 'a', verifiedBy: 'b' }),
    ).toEqual({ ok: false, reason: 'PROOF_MISSING' });
    expect(
      decideLinkage({ proofRef: 'p', requestedBy: 'a', verifiedBy: null }),
    ).toEqual({ ok: false, reason: 'VERIFIER_MISSING' });
    expect(
      decideLinkage({ proofRef: 'p', requestedBy: 'a', verifiedBy: 'a' }),
    ).toEqual({ ok: false, reason: 'SELF_VERIFIED' });
    expect(
      decideLinkage({ proofRef: 'p', requestedBy: 'a', verifiedBy: 'b' }),
    ).toEqual({ ok: true });
  });

  it('BP-EMPLOYMENT-TERMS-AC-001 create an employment relationship with exact employer/tenant/leaf', () => {
    const period = { from: d('2027-01-01'), to: null };
    expect(
      decideEmploymentTerms({
        leafInScope: false,
        proofPresent: true,
        period,
        activePeriods: [],
      }),
    ).toEqual({ ok: false, reason: 'LEAF_OUT_OF_SCOPE' });
    expect(
      decideEmploymentTerms({
        leafInScope: true,
        proofPresent: false,
        period,
        activePeriods: [],
      }),
    ).toEqual({ ok: false, reason: 'PROOF_MISSING' });
    expect(
      decideEmploymentTerms({
        leafInScope: true,
        proofPresent: true,
        period: { from: d('2027-02-01'), to: d('2027-01-01') },
        activePeriods: [],
      }),
    ).toEqual({ ok: false, reason: 'INVALID_PERIOD' });
    expect(
      decideEmploymentTerms({
        leafInScope: true,
        proofPresent: true,
        period,
        activePeriods: [{ from: d('2026-01-01'), to: d('2027-06-01') }],
      }),
    ).toEqual({ ok: false, reason: 'OVERLAP' });
    expect(
      decideEmploymentTerms({
        leafInScope: true,
        proofPresent: true,
        period,
        activePeriods: [{ from: d('2026-01-01'), to: d('2027-01-01') }],
      }),
    ).toEqual({ ok: true });
    expect(
      periodsOverlap(
        { from: d('2026-01-01'), to: null },
        { from: d('2030-01-01'), to: null },
      ),
    ).toBe(true);
  });

  it('withholds the linkage record and grants no capability to a role label', () => {
    expect([...EMPLOYMENT_WITHHELD_OPERATIONS]).toEqual([
      'employment.linkage.record',
    ]);
    for (const cap of Object.values(EMPLOYMENT_CAPABILITIES)) {
      expect(employmentCapabilityGranted(cap, ['admin'])).toBe(false);
    }
  });
});
