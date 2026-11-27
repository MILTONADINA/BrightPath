import 'reflect-metadata';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DepartmentsController } from './departments.controller';
import {
  DepartmentFamilyOperation,
  DepartmentFamilyOperationGuard,
  assertFamilyInvocationAdmitted,
  decideFamilyAdmission,
  type FamilyInvocationSurface,
} from '../common/guards/department-family-operation.guard';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  decideFamilyInvocation,
  noFamilyOperationAdmitted,
  validateFamilyCatalogue,
  type FamilyOperationEntry,
} from '../common/graph-department-policy-policy-helper';
import { DEPARTMENT_FAMILY_IDS } from '../common/capabilities/department-policy.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Feature 13 FR-001 (BP-BLUEPRINT-0160-001, BP-BLUEPRINT-0160-AC-001): every
 * specialist department outcome needs an atomic actor and outcome mapping in
 * the operation catalogue. A department screen, table row, plan string or job
 * title enables nothing, and direct invocation is denied until the mapping is
 * admitted.
 */

const REAL_DEPT = '11111111-1111-4111-8111-111111111111';

/** A principal carrying every label and department fact a caller could hold. */
const HOD_PRINCIPAL = {
  sub: 'hod-1',
  tenant_id: 'tenant-a',
  role: 'hod',
  roles: ['HOD', 'ADMIN', 'PRINCIPAL', 'hod', 'admin', 'principal'],
  job_title: 'Head of Department',
  plan: 'premium',
  hod_assignments: [{ department_id: REAL_DEPT }],
  staff_departments: [{ department_id: REAL_DEPT, left_at: null }],
  department_delegations: [
    { department_id: REAL_DEPT, is_active: true, end_date: null },
  ],
};

/** Capability-shaped strings a job, export or SDK caller might hand in. */
const PRESENTED_FACTS = [
  'HOD',
  'ADMIN',
  'PRINCIPAL',
  'hod_assignments',
  'staff_departments',
  'department_delegations',
  'department.manage',
  REAL_DEPT,
];

function contextFor(handler: object, req: object) {
  return {
    getHandler: () => handler,
    getClass: () => DepartmentsController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
}

function denialOf(run: () => unknown): DomainException {
  try {
    run();
  } catch (error) {
    return error as DomainException;
  }
  throw new Error('expected a typed denial');
}

/** A Prisma stand-in whose every write is a spy. */
function writeSpies() {
  return {
    create: jest.fn(),
    createMany: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn(),
    upsert: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  };
}

/** An array that throws if anything reads it: proves an input is never read. */
function unreadable(name: string): readonly string[] {
  return new Proxy([] as string[], {
    get: (_t, key) => {
      throw new Error(`${name} was read (${String(key)})`);
    },
  });
}

const ADMITTED_MAPPING = {
  actorCapability: 'counseling.case.open',
  scopePredicate: 'TENANT_AND_LEAF' as const,
  releaseProfileRow: 'FIRST_SCHOOL_PORTAL_V1:counseling.case.open',
};

describe('FR-001 a family outcome requires an admitted atomic mapping', () => {
  it('FR-001: the version-controlled catalogue input validates with zero issues', () => {
    expect(validateFamilyCatalogue(DEPARTMENT_FAMILY_CATALOGUE_INPUT)).toEqual(
      [],
    );
  });

  it('FR-001: every specialist family is NOT_LISTED, with no mapping', () => {
    const families = DEPARTMENT_FAMILY_CATALOGUE_INPUT.map((e) => e.family);
    expect([...families].sort()).toEqual([...DEPARTMENT_FAMILY_IDS].sort());
    for (const family of DEPARTMENT_FAMILY_IDS) {
      const entries = DEPARTMENT_FAMILY_CATALOGUE_INPUT.filter(
        (e) => e.family === family,
      );
      expect(entries.length).toBeGreaterThan(0);
      for (const entry of entries) {
        expect(entry.state).toBe('NOT_LISTED');
        expect(entry.admission).toBeUndefined();
      }
    }
    expect(noFamilyOperationAdmitted(DEPARTMENT_FAMILY_CATALOGUE_INPUT)).toBe(
      true,
    );
  });

  it('FR-001: an ADMITTED entry without a mapping and a NOT_LISTED entry with a mapping are both rejected', () => {
    const admittedBare: FamilyOperationEntry = {
      catalogueOperationId: 'BP-DEPT-COUNSEL-001:case.open',
      family: 'BP-DEPT-COUNSEL-001',
      state: 'ADMITTED',
    };
    const admittedPartial: FamilyOperationEntry = {
      catalogueOperationId: 'BP-DEPT-HEALTH-001:visit.record',
      family: 'BP-DEPT-HEALTH-001',
      state: 'ADMITTED',
      admission: { ...ADMITTED_MAPPING, releaseProfileRow: ' ' },
    };
    const notListedMapped: FamilyOperationEntry = {
      catalogueOperationId: 'BP-DEPT-LIBRARY-001:loan.issue',
      family: 'BP-DEPT-LIBRARY-001',
      state: 'NOT_LISTED',
      admission: ADMITTED_MAPPING,
    };
    expect(validateFamilyCatalogue([admittedBare])).toEqual([
      {
        catalogueOperationId: admittedBare.catalogueOperationId,
        reason: 'ADMITTED_WITHOUT_MAPPING',
      },
    ]);
    expect(validateFamilyCatalogue([admittedPartial])).toEqual([
      {
        catalogueOperationId: admittedPartial.catalogueOperationId,
        reason: 'ADMITTED_WITHOUT_MAPPING',
      },
    ]);
    expect(validateFamilyCatalogue([notListedMapped])).toEqual([
      {
        catalogueOperationId: notListedMapped.catalogueOperationId,
        reason: 'NOT_LISTED_WITH_MAPPING',
      },
    ]);
    // An ambiguous catalogue denies every invocation, even with the capability.
    for (const bad of [admittedBare, admittedPartial, notListedMapped]) {
      expect(
        decideFamilyInvocation([bad], {
          catalogueOperationId: bad.catalogueOperationId,
          grantedCapabilities: [ADMITTED_MAPPING.actorCapability],
        }),
      ).toEqual({ allowed: false, reason: 'INVALID_CATALOGUE' });
    }
  });

  it('BP-BLUEPRINT-0160-001 FR-001: direct invocation by route, job, export or SDK method is a typed denial for a fully labelled HOD/ADMIN/PRINCIPAL principal of a real department, and no Prisma write runs', () => {
    const prisma = writeSpies();
    const guard = new DepartmentFamilyOperationGuard(new Reflector());
    expect(
      Array.from(DEPARTMENT_FAMILY_CATALOGUE_INPUT).length,
    ).toBeGreaterThan(0);
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      const handler = function familyHandler() {
        prisma.create({ data: { operation: entry.catalogueOperationId } });
      };
      DepartmentFamilyOperation(entry.catalogueOperationId)(handler);
      const req = {
        user: HOD_PRINCIPAL,
        params: { department_id: REAL_DEPT },
        query: { staff_department_id: 'sd-1' },
        body: {
          hod_assignment_id: 'hod-a-1',
          department_delegation_id: 'del-1',
        },
      };
      const route = denialOf(() => guard.canActivate(contextFor(handler, req)));
      expect(route).toBeInstanceOf(DomainException);
      expect(route.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      expect(route.getStatus()).toBe(404);

      const surfaces: FamilyInvocationSurface[] = ['job', 'export', 'sdk'];
      for (const surface of surfaces) {
        const denied = denialOf(() =>
          assertFamilyInvocationAdmitted(
            surface,
            entry.catalogueOperationId,
            PRESENTED_FACTS,
            HOD_PRINCIPAL.roles,
          ),
        );
        expect(denied).toBeInstanceOf(DomainException);
        expect(denied.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
        expect(denied.getStatus()).toBe(404);
      }
      expect(
        decideFamilyAdmission(entry.catalogueOperationId, PRESENTED_FACTS, [
          ...HOD_PRINCIPAL.roles,
          HOD_PRINCIPAL.job_title,
        ]),
      ).toEqual({ allowed: false, reason: 'NOT_LISTED' });
    }
    for (const write of Object.values(prisma)) {
      expect(write).not.toHaveBeenCalled();
    }
  });

  it('FR-001: no department name, plan string or job title is read as an input', () => {
    // The catalogue decision never touches labels: an unreadable label list
    // passes through without being read.
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      expect(
        decideFamilyInvocation(DEPARTMENT_FAMILY_CATALOGUE_INPUT, {
          catalogueOperationId: entry.catalogueOperationId,
          grantedCapabilities: [],
          labels: unreadable('labels'),
        }),
      ).toEqual({ allowed: false, reason: 'NOT_LISTED' });
      expect(
        decideFamilyAdmission(
          entry.catalogueOperationId,
          [],
          unreadable('labels'),
        ),
      ).toEqual({ allowed: false, reason: 'NOT_LISTED' });
    }

    // Even with an admitted mapping, labels change nothing: only the mapped
    // capability decides.
    const admitted: FamilyOperationEntry[] = [
      {
        catalogueOperationId: 'BP-DEPT-COUNSEL-001:case.open',
        family: 'BP-DEPT-COUNSEL-001',
        state: 'ADMITTED',
        admission: ADMITTED_MAPPING,
      },
    ];
    const titles = [
      'Counselling',
      'Health',
      'Security',
      'premium',
      'enterprise plan',
      'Head of Department',
      'Head of Counselling',
      'School Nurse',
    ];
    for (const labels of [[], titles]) {
      expect(
        decideFamilyAdmission(
          'BP-DEPT-COUNSEL-001:case.open',
          [],
          labels,
          admitted,
        ),
      ).toEqual({ allowed: false, reason: 'CAPABILITY_MISSING' });
      expect(
        decideFamilyAdmission(
          'BP-DEPT-COUNSEL-001:case.open',
          [ADMITTED_MAPPING.actorCapability],
          labels,
          admitted,
        ),
      ).toEqual({ allowed: true });
    }
    // A title handed in as if it were a capability grants nothing either.
    expect(
      decideFamilyAdmission(
        'BP-DEPT-COUNSEL-001:case.open',
        titles,
        [],
        admitted,
      ).allowed,
    ).toBe(false);
  });
});
