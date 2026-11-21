import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AcademicStructureController } from './academic-structure.controller';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import {
  SchoolCapabilityGuard,
  SCHOOL_CAPABILITY_KEY,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_B,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import {
  assessmentReadActor,
  DEFINITION_LIST_CAPABILITIES,
  isSchoolWideReader,
} from './assessment-read-actor.helper';

/**
 * BP-ASSESSMENT-DEFINE-001 admission (FIRST_SCHOOL_PORTAL_V1 list A row 29, OWNER-GRANT-001,
 * CLAUDE.md rule 10): feature-02's API table gives POST /academic/assessments (line 150),
 * PUT /academic/assessments/{id} (line 151), GET /academic/assessments/{id}/versions (line 152)
 * and GET /academic/assessments (line 154) to the same capability, so none admits a role label.
 * The list route also admits BP-GRADE-DRAFT-001 because a teacher grant never carries
 * BP-ASSESSMENT-DEFINE-001 (first-school-role.catalogue.ts), and line 122 keeps the teacher read:
 * that grant is scoped to the assigned subject/cohort, never the whole leaf. The REAL route
 * metadata drives the REAL guard.
 */
interface DefinerRoute {
  row: 'BP-ASSESSMENT-DEFINE-001';
  label: string;
  controller: object;
  handler: string;
  capabilities: readonly string[];
  /** True when a plain teacher grant (BP-GRADE-DRAFT-001) admits the route (line 122). */
  teacherGrantAdmits: boolean;
}

const ROUTES: DefinerRoute[] = [
  {
    row: 'BP-ASSESSMENT-DEFINE-001',
    label: 'POST /academic/assessments (feature-02 line 150)',
    controller: AcademicStructureController,
    handler: 'define',
    capabilities: ['BP-ASSESSMENT-DEFINE-001'],
    teacherGrantAdmits: false,
  },
  {
    row: 'BP-ASSESSMENT-DEFINE-001',
    label: 'PUT /academic/assessments/{id} (feature-02 line 151)',
    controller: AcademicStructureController,
    handler: 'change',
    capabilities: ['BP-ASSESSMENT-DEFINE-001'],
    teacherGrantAdmits: false,
  },
  {
    row: 'BP-ASSESSMENT-DEFINE-001',
    label: 'GET /academic/assessments/{id}/versions (feature-02 line 152)',
    controller: AcademicAssessmentReadController,
    handler: 'versions',
    capabilities: ['BP-ASSESSMENT-DEFINE-001'],
    teacherGrantAdmits: false,
  },
  {
    row: 'BP-ASSESSMENT-DEFINE-001',
    label: 'GET /academic/assessments (feature-02 line 154)',
    controller: AcademicAssessmentReadController,
    handler: 'list',
    capabilities: DEFINITION_LIST_CAPABILITIES,
    teacherGrantAdmits: true,
  },
];

const LIST_ROUTE = ROUTES[3];

const handlerOf = (route: DefinerRoute): unknown =>
  (route.controller as unknown as { prototype: Record<string, unknown> })
    .prototype[route.handler];

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (
  route: DefinerRoute,
  req: SchoolCapabilityRequest,
): ExecutionContext =>
  ({
    getHandler: () => handlerOf(route),
    getClass: () => route.controller,
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;
const req = (sub: string): SchoolCapabilityRequest => ({
  user: { sub, tenant_id: TENANT_A },
});

describe('BP-ASSESSMENT-DEFINE-001 admission by catalogue grant', () => {
  it('BP-ASSESSMENT-DEFINE-001 list A row 29: the school administrator holding the grant is admitted', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    const request = req(STAFF);
    await expect(
      guardFor(db).canActivate(ctx(ROUTES[0], request)),
    ).resolves.toBe(true);
    expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
      'BP-ASSESSMENT-DEFINE-001',
    ]);
  });

  it('BP-ASSESSMENT-DEFINE-001 list A row 29: a teacher label without the grant is refused', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'teacher',
      granted_by: ADMIN,
    });
    await expect(
      guardFor(db).canActivate(ctx(ROUTES[0], req(STAFF_2))),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  for (const route of ROUTES) {
    it(`${route.row} admission: ${route.label} declares the grant, not @Roles`, () => {
      expect(Reflect.getMetadata(ROLES_KEY, handlerOf(route))).toBeUndefined();
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, handlerOf(route))).toBe(true);
      expect(
        Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handlerOf(route)),
      ).toEqual([...route.capabilities]);
    });

    it(`${route.row} admission: ${route.label} admits the grant holder`, async () => {
      const db = grantStoreFake();
      seedGrant(db, {
        principal_id: STAFF,
        role: 'school_administrator',
        granted_by: ADMIN,
      });
      const request = req(STAFF);
      await expect(guardFor(db).canActivate(ctx(route, request))).resolves.toBe(
        true,
      );
      // The guard narrows the request scope to the schools the grant covers.
      expect(request.organizationScope?.organizationIds).toEqual([SCHOOL_A]);
    });

    if (route.teacherGrantAdmits) {
      it(`${route.row} admission: ${route.label} admits the teacher grant for the assigned subject/cohort only`, async () => {
        const db = grantStoreFake();
        seedGrant(db, {
          principal_id: STAFF_2,
          role: 'teacher',
          granted_by: ADMIN,
        });
        const request = req(STAFF_2);
        await expect(
          guardFor(db).canActivate(ctx(route, request)),
        ).resolves.toBe(true);
        // A teacher grant carries BP-GRADE-DRAFT-001, never the leaf-wide define capability.
        expect(
          request.schoolCapabilityGrants?.map((g) => g.capability),
        ).toEqual(['BP-GRADE-DRAFT-001']);
        // feature-02 line 122: the teacher reads definitions for the assigned subject/cohort,
        // so the admitting teacher grant must not widen the read to the whole school leaf.
        const actor = assessmentReadActor({
          user: { sub: STAFF_2 },
          schoolCapabilityGrants: request.schoolCapabilityGrants,
        });
        expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(false);
      });
    } else {
      it(`${route.row} admission: ${route.label} refuses a role label without the grant`, async () => {
        const db = grantStoreFake();
        seedGrant(db, {
          principal_id: STAFF_2,
          role: 'teacher',
          granted_by: ADMIN,
        });
        await expect(
          guardFor(db).canActivate(ctx(route, req(STAFF_2))),
        ).rejects.toBeInstanceOf(ForbiddenException);
      });
    }
  }

  it('BP-ASSESSMENT-DEFINE-001 read scope: the grant admits a school-wide read of its own school only', () => {
    // @SkipRoles() leaves roleRows empty on these routes, so the grant (not a role label) decides
    // whether the caller reads every definition of the school leaf (feature-02 "Read scope" row).
    const actor = assessmentReadActor({
      user: { sub: STAFF },
      schoolCapabilityGrants: [
        {
          organizationId: SCHOOL_A,
          role: 'school_administrator',
          capability: 'BP-ASSESSMENT-DEFINE-001',
        },
      ],
    });
    expect(actor.roleRows).toEqual([]);
    expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(true);
    expect(isSchoolWideReader(actor, SCHOOL_B)).toBe(false);
  });

  it('BP-ASSESSMENT-DEFINE-001 read scope: GET /academic/assessments admits the grant over both capabilities', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    const request = req(STAFF);
    await expect(
      guardFor(db).canActivate(ctx(LIST_ROUTE, request)),
    ).resolves.toBe(true);
    // The administrator holds DEFINE only; the teacher capability adds nothing for them.
    expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
      'BP-ASSESSMENT-DEFINE-001',
    ]);
    const actor = assessmentReadActor({
      user: { sub: STAFF },
      schoolCapabilityGrants: request.schoolCapabilityGrants,
    });
    expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(true);
  });
});
