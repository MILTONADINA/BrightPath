import {
  DEPARTMENT_FACT_KINDS,
  catalogueBindsFamilyToDepartmentFact,
  delegationIsCurrent,
  departmentFactKindsIn,
  familyAuthorityFromDelegation,
  familyCapabilitiesForRequest,
  isDepartmentFactAuthority,
  isDepartmentFactShaped,
  withoutDepartmentFacts,
} from './department-family-boundary.helper';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  type FamilyOperationEntry,
} from '../common/graph-department-policy-policy-helper';

const NOW = new Date('2026-11-12T10:00:00Z');
const DAY = 24 * 60 * 60 * 1000;

describe('department family boundary helper (Feature 13 FR-004)', () => {
  it('never treats a department fact kind as authority', () => {
    expect(Array.from(DEPARTMENT_FACT_KINDS).length).toBeGreaterThan(0);
    for (const kind of DEPARTMENT_FACT_KINDS) {
      expect(isDepartmentFactAuthority(kind)).toBe(false);
    }
  });

  it('names the department facts a request carries by kind only, never by value', () => {
    const kinds = departmentFactKindsIn({
      params: { departmentId: 'dept-secret' },
      query: { membership_id: 'm-1' },
      body: {
        hod_assignment_id: 'h-1',
        delegation_id: 'del-1',
        note: 'unrelated',
      },
    });
    expect(kinds).toEqual([
      'department_id',
      'staff_departments',
      'hod_assignments',
      'department_delegations',
    ]);
    expect(JSON.stringify(kinds)).not.toMatch(/dept-secret|m-1|h-1|del-1/);
    expect(departmentFactKindsIn({ params: null, body: 'x' })).toEqual([]);
  });

  it('recognises department facts, module capabilities and HOD labels presented as capabilities', () => {
    for (const shaped of [
      'department.read',
      'department.manage',
      'departments',
      'staff_departments',
      'hod_assignments:dept-x',
      'department_delegations',
      'HOD',
      'head_of_department',
      'Head of Department',
      'delegation',
      'membership',
    ]) {
      expect(isDepartmentFactShaped(shaped)).toBe(true);
    }
    for (const real of [
      'counseling.case.open',
      'health.visit.record',
      'library.loan.issue',
    ]) {
      expect(isDepartmentFactShaped(real)).toBe(false);
    }
  });

  it('strips every department fact so only real capabilities reach the family decision', () => {
    expect(
      withoutDepartmentFacts([
        'department.manage',
        'hod',
        'staff_departments',
        '',
        '  ',
        'counseling.case.open',
      ]),
    ).toEqual(['counseling.case.open']);
  });

  it('derives no capability from a request: ids in params, query or body grant nothing', () => {
    const granted = familyCapabilitiesForRequest({
      params: { department_id: 'dept-x' },
      query: { delegation_id: 'del-1' },
      body: { capabilities: ['counseling.case.open'] },
    });
    expect(granted).toEqual([]);
    expect(Object.isFrozen(granted)).toBe(true);
  });

  it('flags a catalogue that admits a family operation on a department fact', () => {
    expect(
      catalogueBindsFamilyToDepartmentFact(DEPARTMENT_FAMILY_CATALOGUE_INPUT),
    ).toBe(false);
    const bound: FamilyOperationEntry = {
      catalogueOperationId: 'health.visit.record',
      family: 'BP-DEPT-HEALTH-001',
      state: 'ADMITTED',
      admission: {
        actorCapability: 'hod_assignments',
        scopePredicate: 'TENANT_AND_LEAF',
        releaseProfileRow: 'ROW-1',
      },
    };
    expect(catalogueBindsFamilyToDepartmentFact([bound])).toBe(true);
    const real = {
      ...bound,
      admission: {
        ...bound.admission!,
        actorCapability: 'health.visit.record',
      },
    };
    expect(catalogueBindsFamilyToDepartmentFact([real])).toBe(false);
  });

  it('reports a delegation as current only inside its window and while not revoked', () => {
    expect(delegationIsCurrent({ is_active: true }, NOW)).toBe(true);
    expect(
      delegationIsCurrent(
        {
          is_active: true,
          start_date: new Date(NOW.getTime() - DAY),
          end_date: null,
        },
        NOW,
      ),
    ).toBe(true);
    // Revoked.
    expect(delegationIsCurrent({ is_active: false }, NOW)).toBe(false);
    // Expired (end is exclusive).
    expect(
      delegationIsCurrent({ end_date: new Date(NOW.getTime() - DAY) }, NOW),
    ).toBe(false);
    expect(delegationIsCurrent({ end_date: NOW }, NOW)).toBe(false);
    // Not yet started.
    expect(
      delegationIsCurrent({ start_date: new Date(NOW.getTime() + DAY) }, NOW),
    ).toBe(false);
  });

  it('ignores expired and revoked delegations as authority, and a current one grants nothing either', () => {
    const rows = [
      { is_active: false },
      { is_active: true, end_date: new Date(NOW.getTime() - DAY) },
      {
        is_active: true,
        start_date: new Date(NOW.getTime() - DAY),
        end_date: null,
      },
    ];
    for (const row of rows) {
      expect(familyAuthorityFromDelegation(row, NOW)).toEqual([]);
    }
  });
});
