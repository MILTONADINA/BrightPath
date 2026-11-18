import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  FamilyOperationEntry,
  decideFamilyInvocation,
  noFamilyOperationAdmitted,
  validateFamilyCatalogue,
} from './graph-department-policy-policy-helper';
import { DEPARTMENT_FAMILY_IDS } from './capabilities/department-policy.capabilities';

const admitted: FamilyOperationEntry = {
  catalogueOperationId: 'counseling.case.open',
  family: 'BP-DEPT-COUNSEL-001',
  state: 'ADMITTED',
  admission: {
    actorCapability: 'counseling.case.open',
    scopePredicate: 'TENANT_AND_LEAF',
    releaseProfileRow: 'PROFILE-ROW-1',
  },
};

describe('graph department policy policy helper', () => {
  it('BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable', () => {
    // The shipped catalogue input is valid and lists every family NOT_LISTED.
    expect(validateFamilyCatalogue(DEPARTMENT_FAMILY_CATALOGUE_INPUT)).toEqual(
      [],
    );
    expect(noFamilyOperationAdmitted(DEPARTMENT_FAMILY_CATALOGUE_INPUT)).toBe(
      true,
    );
    expect(
      new Set(DEPARTMENT_FAMILY_CATALOGUE_INPUT.map((e) => e.family)),
    ).toEqual(new Set(DEPARTMENT_FAMILY_IDS));

    // An HOD label, a department name and a job title never enable an operation,
    // even when the caller also holds an unrelated capability.
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      expect(
        decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
          catalogueOperationId: entry.catalogueOperationId,
          grantedCapabilities: ['department.read', 'department.manage'],
          labels: [
            'HOD',
            'PRINCIPAL',
            'ADMIN',
            'Health',
            'Head of Counselling',
          ],
        }),
      ).toEqual({ allowed: false, reason: 'NOT_LISTED' });
    }

    // An unknown operation id is denied, never defaulted open.
    expect(
      decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
        catalogueOperationId: 'health.visit.record',
        grantedCapabilities: ['health.visit.record'],
        labels: ['HOD'],
      }),
    ).toEqual({ allowed: false, reason: 'NOT_LISTED' });

    // Only an atomic actor/outcome mapping admits, and only for its capability.
    const catalogue = [admitted];
    expect(
      decideFamilyInvocation(catalogue, {
        catalogueOperationId: 'counseling.case.open',
        grantedCapabilities: [],
        labels: ['HOD'],
      }),
    ).toEqual({ allowed: false, reason: 'CAPABILITY_MISSING' });
    expect(
      decideFamilyInvocation(catalogue, {
        catalogueOperationId: 'counseling.case.open',
        grantedCapabilities: ['counseling.case.open'],
      }),
    ).toEqual({ allowed: true });
  });

  it('rejects every ambiguous catalogue state (SC-001)', () => {
    const bad: FamilyOperationEntry[] = [
      { ...admitted, admission: undefined },
      {
        catalogueOperationId: 'x',
        family: 'BP-DEPT-ICT-001',
        state: 'NOT_LISTED',
        admission: admitted.admission,
      },
      {
        catalogueOperationId: 'x',
        family: 'BP-DEPT-ICT-001',
        state: 'NOT_LISTED',
      },
      {
        catalogueOperationId: 'y',
        family: 'BP-DEPT-NOPE-001' as never,
        state: 'NOT_LISTED',
      },
      {
        catalogueOperationId: ' ',
        family: 'BP-DEPT-ICT-001',
        state: 'NOT_LISTED',
      },
      {
        catalogueOperationId: 'z',
        family: 'BP-DEPT-ICT-001',
        state: 'ENABLED' as never,
      },
      {
        ...admitted,
        catalogueOperationId: 'w',
        admission: { ...admitted.admission!, releaseProfileRow: '' },
      },
    ];
    expect(validateFamilyCatalogue(bad).map((i) => i.reason)).toEqual([
      'ADMITTED_WITHOUT_MAPPING',
      'NOT_LISTED_WITH_MAPPING',
      'DUPLICATE_OPERATION',
      'UNKNOWN_FAMILY',
      'EMPTY_OPERATION_ID',
      'UNKNOWN_STATE',
      'ADMITTED_WITHOUT_MAPPING',
    ]);
  });

  it('fails closed on an invalid catalogue even for a mapped capability', () => {
    expect(
      decideFamilyInvocation([admitted, admitted], {
        catalogueOperationId: 'counseling.case.open',
        grantedCapabilities: ['counseling.case.open'],
      }),
    ).toEqual({ allowed: false, reason: 'INVALID_CATALOGUE' });
  });

  it('US-13.1: an HOD label, job title, department name or plan string never changes the decision', () => {
    const labelSets: string[][] = [
      [],
      ['HOD', 'ADMIN', 'PRINCIPAL'],
      ['Head of Counselling', 'Health', 'Security', 'Counselling'],
      ['plan:premium-with-counseling-health-library'],
    ];
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      const decisions = labelSets.map((labels) =>
        decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
          catalogueOperationId: entry.catalogueOperationId,
          grantedCapabilities: [],
          labels,
        }),
      );
      for (const decision of decisions) {
        expect(decision).toEqual({ allowed: false, reason: 'NOT_LISTED' });
      }
    }
    // Even for an admitted operation a label is not its mapped capability.
    expect(
      decideFamilyInvocation([admitted], {
        catalogueOperationId: 'counseling.case.open',
        grantedCapabilities: [],
        labels: ['counseling.case.open', 'HOD'],
      }),
    ).toEqual({ allowed: false, reason: 'CAPABILITY_MISSING' });
  });

  it('FR-004: department module capabilities grant no family operation', () => {
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      expect(
        decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
          catalogueOperationId: entry.catalogueOperationId,
          grantedCapabilities: [
            'department.read',
            'department.manage',
            'hod_assignments',
            'staff_departments',
            'department_delegations',
          ],
        }).allowed,
      ).toBe(false);
    }
    expect(noFamilyOperationAdmitted(DEPARTMENT_FAMILY_CATALOGUE_INPUT)).toBe(
      true,
    );
  });
});
