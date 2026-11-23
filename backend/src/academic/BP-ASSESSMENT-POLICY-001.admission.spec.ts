import {
  ForbiddenException,
  NotFoundException,
  type Type,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { AcademicAssessmentReadController } from './academic-assessment-read.controller';
import { AcademicAssessmentPolicyController } from './academic-assessment-policy.controller';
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
  DEFINITION_PREVIEW_CAPABILITIES,
  isSchoolWideReader,
  POLICY_READ_CAPABILITIES,
} from './assessment-read-actor.helper';
import { assertSchoolInScope } from './academic-structure.helper';

/**
 * BP-ASSESSMENT-POLICY-001 admission (FIRST_SCHOOL_PORTAL_V1 list A row 20, OWNER-GRANT-001,
 * CLAUDE.md rule 10): feature-02's API table gives publish (line 147), supersede (line 148),
 * list (line 149), read (line 153) and preview (line 155) to that capability, so every route
 * admits the holder of the catalogue grant and never a role label. BP-GRADE-DRAFT-001 is
 * admitted on the read rows as well because a teacher grant (the line-122 reader) never carries
 * BP-ASSESSMENT-POLICY-001: on a policy read that grant keeps the caller inside the granting
 * school leaf, and on preview it keeps the assigned subject/cohort scope and writes nothing.
 * The REAL route metadata drives the REAL guard.
 */
type Handler = (...args: never[]) => unknown;

interface PolicyRoute {
  row: 'BP-ASSESSMENT-POLICY-001';
  label: string;
  controller: Type<unknown>;
  handler: Handler;
  capabilities: readonly string[];
  /** True when a plain teacher grant (BP-GRADE-DRAFT-001) admits the route (line 122). */
  teacherGrantAdmits: boolean;
  /** How line 122 scopes the admitting teacher grant's read. */
  teacherReadScope?: 'assigned-pair' | 'school-leaf';
}

const ROUTES: PolicyRoute[] = [
  {
    row: 'BP-ASSESSMENT-POLICY-001',
    label: 'POST /academic/assessment-policies (feature-02 line 147)',
    controller: AcademicAssessmentPolicyController,
    handler: AcademicAssessmentPolicyController.prototype.publish,
    capabilities: ['BP-ASSESSMENT-POLICY-001'],
    teacherGrantAdmits: false,
  },
  {
    row: 'BP-ASSESSMENT-POLICY-001',
    label:
      'POST /academic/assessment-policies/{id}/supersede (feature-02 line 148)',
    controller: AcademicAssessmentPolicyController,
    handler: AcademicAssessmentPolicyController.prototype.supersede,
    capabilities: ['BP-ASSESSMENT-POLICY-001'],
    teacherGrantAdmits: false,
  },
  {
    row: 'BP-ASSESSMENT-POLICY-001',
    label: 'GET /academic/assessment-policies (feature-02 line 149)',
    controller: AcademicAssessmentPolicyController,
    handler: AcademicAssessmentPolicyController.prototype.listPolicies,
    capabilities: POLICY_READ_CAPABILITIES,
    teacherGrantAdmits: true,
    teacherReadScope: 'school-leaf',
  },
  {
    row: 'BP-ASSESSMENT-POLICY-001',
    label: 'GET /academic/assessment-policies/{id} (feature-02 line 153)',
    controller: AcademicAssessmentPolicyController,
    handler: AcademicAssessmentPolicyController.prototype.getPolicy,
    capabilities: POLICY_READ_CAPABILITIES,
    teacherGrantAdmits: true,
    teacherReadScope: 'school-leaf',
  },
  {
    row: 'BP-ASSESSMENT-POLICY-001',
    label: 'POST /academic/assessments/{id}/preview (feature-02 line 155)',
    controller: AcademicAssessmentReadController,
    handler: AcademicAssessmentReadController.prototype.preview,
    capabilities: DEFINITION_PREVIEW_CAPABILITIES,
    teacherGrantAdmits: true,
    teacherReadScope: 'assigned-pair',
  },
];

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
/** The guards a handler actually sits behind, controller-level and route-level. */
const guardsOf = (route: PolicyRoute): unknown[] => [
  ...(Reflect.getMetadata(GUARDS_METADATA, route.controller) ?? []),
  ...(Reflect.getMetadata(GUARDS_METADATA, route.handler) ?? []),
];

/** The repo's own ExecutionContext implementation: typed by Nest, so the spec needs no cast. */
const ctx = (route: PolicyRoute, req: SchoolCapabilityRequest) =>
  new ExecutionContextHost([req], route.controller, route.handler);
const req = (sub: string): SchoolCapabilityRequest => ({
  user: { sub, tenant_id: TENANT_A },
});

describe('BP-ASSESSMENT-POLICY-001 admission by catalogue grant', () => {
  for (const route of ROUTES) {
    it(`${route.row} admission: ${route.label} declares the grant, not @Roles`, () => {
      expect(Reflect.getMetadata(ROLES_KEY, route.handler)).toBeUndefined();
      expect(Reflect.getMetadata(SKIP_ROLES_KEY, route.handler)).toBe(true);
      expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, route.handler)).toEqual(
        [...route.capabilities],
      );
      // The metadata admits nobody unless the guard that reads it is attached.
      expect(guardsOf(route)).toContain(SchoolCapabilityGuard);
    });

    it(`${route.row} admission: ${route.label} admits the policy grant holder`, async () => {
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
      // The administrator holds the policy capability; the teacher capability adds nothing.
      expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
        'BP-ASSESSMENT-POLICY-001',
      ]);
    });

    if (route.teacherGrantAdmits) {
      it(`${route.row} admission: ${route.label} admits the teacher grant for its line-122 scope only`, async () => {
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
        expect(
          request.schoolCapabilityGrants?.map((g) => g.capability),
        ).toEqual(['BP-GRADE-DRAFT-001']);
        if (route.teacherReadScope === 'assigned-pair') {
          // feature-02 line 122: a teacher previews definitions for the assigned subject/cohort,
          // so the admitting teacher grant must not widen the read to the whole school leaf.
          const actor = assessmentReadActor({
            user: { sub: STAFF_2 },
            schoolCapabilityGrants: request.schoolCapabilityGrants,
          });
          expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(false);
        } else {
          // feature-02 line 122: staff read policy versions for their school leaf. A policy
          // version carries no subject/cohort, so the grant's own leaf is the whole read and a
          // sibling school of the same tenant stays outside it.
          expect(request.organizationScope?.organizationIds).toEqual([
            SCHOOL_A,
          ]);
          expect(() =>
            assertSchoolInScope(request.organizationScope, SCHOOL_A),
          ).not.toThrow();
          expect(() =>
            assertSchoolInScope(request.organizationScope, SCHOOL_B),
          ).toThrow(NotFoundException);
        }
      });
    } else {
      it(`${route.row} admission: ${route.label} refuses a teacher grant (line 123: a teacher cannot publish policy)`, async () => {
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

  it('BP-ASSESSMENT-POLICY-001 admission: POST /academic/assessment-policies (feature-02 line 147) refuses a grant that holds neither capability', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    await expect(
      guardFor(db).canActivate(ctx(ROUTES[0], req(STAFF_2))),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-ASSESSMENT-POLICY-001 read scope: the policy grant admits a school-wide read of its own school only', () => {
    // @SkipRoles() leaves roleRows empty on these routes, so the grant (not a role label) admits
    // the caller; the guard's scope is what keeps the read inside the granting leaf.
    const actor = assessmentReadActor({
      user: { sub: STAFF },
      schoolCapabilityGrants: [
        {
          organizationId: SCHOOL_A,
          role: 'school_administrator',
          capability: 'BP-ASSESSMENT-POLICY-001',
        },
      ],
    });
    expect(actor.roleRows).toEqual([]);
    expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(true);
    expect(isSchoolWideReader(actor, SCHOOL_B)).toBe(false);
  });
});
