import 'reflect-metadata';
import { DepartmentsService } from './departments.service';
import { DepartmentsController } from './departments.controller';
import { DepartmentsModule } from './departments.module';
import type { DepartmentLeafScope } from './department-scope.helper';
import {
  DepartmentFamilyOperationGuard,
  assertFamilyInvocationAdmitted,
  decideFamilyAdmission,
  type FamilyInvocationSurface,
} from '../common/guards/department-family-operation.guard';
import { ErrorCode } from '../common/errors/error-codes';
import {
  departmentFactKindsIn,
  familyAuthorityFromDelegation,
  familyCapabilitiesForRequest,
  withoutDepartmentFacts,
} from './department-family-boundary.helper';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  type FamilyOperationEntry,
} from '../common/graph-department-policy-policy-helper';

/**
 * Feature 13 FR-004: department-family tables, jobs, exports and SDK
 * operations are never reachable through department ids,
 * `department_delegations` rows or `staff_departments` memberships.
 */

const SCOPE: DepartmentLeafScope = {
  tenantId: 'tenant-a',
  organizationIds: ['leaf-s1'],
  actorUserId: 'hod-1',
};
const DEPT = '11111111-1111-4111-8111-111111111111';

/** Every Prisma model the department module is allowed to touch. */
const DEPARTMENT_MODULE_MODELS = new Set([
  'departments',
  'staff',
  'organizations',
  'staff_departments',
  'hod_assignments',
  'department_delegations',
  'subjects',
  'assessments',
  'grades',
  'audit_logs',
  'schools',
]);

const FAMILY_TABLE =
  /counsel|health|clinic|nurse|medical|librar|book|ict|ticket|transport|vehicle|security|visitor|gate|boarding|dorm|hostel|activit|club/i;

/** A Prisma stand-in that records every model and method a call touches. */
function recordingPrisma() {
  const touched: Array<[string, string]> = [];
  const result = (method: string) => {
    if (method === 'count') return 0;
    if (method === 'findMany' || method === 'createManyAndReturn') return [];
    if (method === 'deleteMany' || method === 'createMany') return { count: 0 };
    return { id: DEPT, organization_id: 'leaf-s1' };
  };
  const model = (name: string) =>
    new Proxy(
      {},
      {
        get: (_t, method: string) => async () => {
          touched.push([name, method]);
          return result(method);
        },
      },
    );
  const client: Record<string, unknown> = new Proxy(
    {},
    {
      get: (_t, name: string) => {
        if (name === '$transaction')
          return async (fn: (tx: unknown) => unknown) => fn(client);
        if (name === '$queryRaw') return async () => [{ id: DEPT }];
        if (name === 'then') return undefined;
        return model(name);
      },
    },
  );
  return { client, touched };
}

describe('FR-004 department facts are never a path to a family effect', () => {
  it('NOT_PROVEN: BP-BLUEPRINT-0160-001 FR-004 only DepartmentsService is shown to touch no family table; the family modules that own those tables are not swept, and no real job, export, SDK operation or family route calls the admission check (DepartmentFamilyOperationGuard is wired to no handler): no family table, job, export or SDK operation is reachable through a department id, a department_delegations row or a staff_departments membership', async () => {
    // Tables: every department operation touches department-module tables only.
    const { client, touched } = recordingPrisma();
    const service = new DepartmentsService(client as never);
    await service.findOne(DEPT, SCOPE);
    await service.update(DEPT, { name: 'Library' }, SCOPE);
    await service.remove(DEPT, SCOPE);
    await service.getStats(DEPT, SCOPE);
    expect(touched.length).toBeGreaterThan(0);
    for (const [model, method] of touched) {
      expect(DEPARTMENT_MODULE_MODELS.has(model)).toBe(true);
      expect(model).not.toMatch(FAMILY_TABLE);
      if (['staff_departments', 'department_delegations'].includes(model)) {
        expect(method).toBe('count');
      }
    }

    // Jobs, exports, SDK methods and routes: an operation that IS admitted on
    // a real capability stays denied when the caller presents department facts.
    const admitted: FamilyOperationEntry = {
      catalogueOperationId: 'counseling.case.read',
      family: DEPARTMENT_FAMILY_CATALOGUE_INPUT[0].family,
      state: 'ADMITTED',
      admission: {
        actorCapability: 'counseling.case.read',
        scopePredicate: 'TENANT_AND_LEAF',
        releaseProfileRow: 'ROW-FIXTURE-1',
      },
    };
    const facts = [DEPT, 'department_delegations', 'staff_departments'];
    const surfaces: FamilyInvocationSurface[] = [
      'route',
      'job',
      'export',
      'sdk',
    ];
    for (const surface of surfaces) {
      for (const fact of facts) {
        expect(() =>
          assertFamilyInvocationAdmitted(
            surface,
            admitted.catalogueOperationId,
            [fact],
            [],
            [admitted],
          ),
        ).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        );
      }
      // The real capability is what admits it (the denial above is not vacuous).
      expect(() =>
        assertFamilyInvocationAdmitted(
          surface,
          admitted.catalogueOperationId,
          ['counseling.case.read'],
          [],
          [admitted],
        ),
      ).not.toThrow();
    }
    // A catalogue that names a membership or delegation as the actor
    // capability denies every invocation, even one presenting that fact.
    for (const fact of ['staff_departments', 'department_delegations']) {
      const bound: FamilyOperationEntry = {
        ...admitted,
        admission: { ...admitted.admission!, actorCapability: fact },
      };
      expect(
        decideFamilyAdmission(bound.catalogueOperationId, [fact], [], [bound]),
      ).toEqual({
        allowed: false,
        reason: 'DEPARTMENT_FACT_AS_AUTHORITY',
      });
    }

    // Request values and delegation rows never become a capability.
    expect(
      familyCapabilitiesForRequest({
        params: { department_id: DEPT },
        query: { staff_department_id: 'sd-1' },
        body: { department_delegation_id: 'del-1' },
      }),
    ).toEqual([]);
    expect(
      familyAuthorityFromDelegation(
        { is_active: true },
        new Date('2026-11-12T00:00:00Z'),
      ),
    ).toEqual([]);

    // The module exports no family surface beyond the admission guard.
    const exported: Array<{ name: string }> =
      Reflect.getMetadata('exports', DepartmentsModule) ?? [];
    expect(exported.map((e) => e.name).sort()).toEqual([
      'DepartmentFamilyOperationGuard',
      'DepartmentsService',
    ]);
  });

  it('FR-004: every department operation touches only department-module tables', async () => {
    const { client, touched } = recordingPrisma();
    const service = new DepartmentsService(client as never);
    const calls: Array<() => Promise<unknown>> = [
      () => service.create({ name: 'Health', school_id: 'leaf-s1' }, SCOPE),
      () =>
        service.createBulk(
          [
            { name: 'Counselling', school_id: 'leaf-s1' },
            { name: 'Security', school_id: 'leaf-s1' },
          ],
          SCOPE,
        ),
      () => service.findAll(SCOPE, {}),
      () => service.findOne(DEPT, SCOPE),
      () => service.update(DEPT, { name: 'Library' }, SCOPE),
      () => service.remove(DEPT, SCOPE),
      () => service.getStats(DEPT, SCOPE),
    ];
    for (const call of calls) {
      await call().catch(() => undefined);
    }
    expect(touched.length).toBeGreaterThan(0);
    for (const [model] of touched) {
      expect(DEPARTMENT_MODULE_MODELS.has(model)).toBe(true);
      expect(model).not.toMatch(FAMILY_TABLE);
    }
    // Memberships, HOD assignments and delegations are only counted (delete
    // guard, stats); no row of them is ever read as an authority input.
    for (const [model, method] of touched) {
      if (
        [
          'staff_departments',
          'hod_assignments',
          'department_delegations',
        ].includes(model)
      ) {
        expect(method).toBe('count');
      }
    }
  });

  it('FR-004: the departments module exposes no family route, provider or export beyond the admission guard', () => {
    const handlers: Record<string, object> =
      DepartmentsController.prototype as never;
    const routes = Object.getOwnPropertyNames(DepartmentsController.prototype)
      .filter((name) => name !== 'constructor')
      .map((name) => String(Reflect.getMetadata('path', handlers[name]) ?? ''));
    for (const path of routes) expect(path).not.toMatch(FAMILY_TABLE);
    const exported: Array<{ name: string }> =
      Reflect.getMetadata('exports', DepartmentsModule) ?? [];
    expect(exported.map((e) => e.name).sort()).toEqual([
      'DepartmentFamilyOperationGuard',
      'DepartmentsService',
    ]);
    expect(exported).toContain(DepartmentFamilyOperationGuard);
  });

  it('FR-004: department ids, memberships and delegations in a request never become a capability', () => {
    const carrier = {
      params: { department_id: DEPT },
      query: { staff_department_id: 'sd-1' },
      body: { department_delegation_id: 'del-1', hod_assignment_id: 'h-1' },
    };
    expect(departmentFactKindsIn(carrier)).toHaveLength(4);
    expect(familyCapabilitiesForRequest(carrier)).toEqual([]);
    expect(
      withoutDepartmentFacts([
        DEPT,
        'department_id',
        'staff_departments',
        'department_delegations',
      ]),
    ).toEqual([DEPT]);
    for (const entry of DEPARTMENT_FAMILY_CATALOGUE_INPUT) {
      expect(
        decideFamilyAdmission(entry.catalogueOperationId, [
          DEPT,
          'department_delegations',
          'staff_departments',
        ]).allowed,
      ).toBe(false);
    }
  });

  it('FR-004: an expired or revoked department_delegations row is ignored as authority', () => {
    const now = new Date('2026-11-12T00:00:00Z');
    expect(familyAuthorityFromDelegation({ is_active: false }, now)).toEqual(
      [],
    );
    expect(
      familyAuthorityFromDelegation(
        { is_active: true, end_date: new Date('2026-10-01T00:00:00Z') },
        now,
      ),
    ).toEqual([]);
  });
});
