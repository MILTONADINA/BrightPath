import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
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
} from './assessment-read-actor.helper';

/**
 * BP-ASSESSMENT-POLICY-001 admission (FIRST_SCHOOL_PORTAL_V1 list A row 20, OWNER-GRANT-001,
 * CLAUDE.md rule 10): feature-02's API table gives POST /academic/assessments/{id}/preview
 * (line 155) to that capability, so the route admits the holder of the catalogue grant and never
 * a role label. BP-GRADE-DRAFT-001 is admitted as well because a teacher grant (the line-122
 * reader of an assigned subject/cohort) never carries BP-ASSESSMENT-POLICY-001; that grant keeps
 * the assigned-pair scope and preview writes nothing. The REAL route metadata drives the REAL
 * guard.
 */
const PREVIEW = AcademicAssessmentReadController.prototype.preview;

const handlerOf = (): unknown => PREVIEW;

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (req: SchoolCapabilityRequest): ExecutionContext =>
  ({
    getHandler: handlerOf,
    getClass: () => AcademicAssessmentReadController,
    switchToHttp: () => ({ getRequest: () => req }),
  }) as unknown as ExecutionContext;
const req = (sub: string): SchoolCapabilityRequest => ({
  user: { sub, tenant_id: TENANT_A },
});

describe('BP-ASSESSMENT-POLICY-001 admission by catalogue grant', () => {
  it('BP-ASSESSMENT-POLICY-001 admission: POST /academic/assessments/{id}/preview (feature-02 line 155) declares the grant, not @Roles', () => {
    expect(Reflect.getMetadata(ROLES_KEY, handlerOf())).toBeUndefined();
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handlerOf())).toBe(true);
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handlerOf())).toEqual([
      ...DEFINITION_PREVIEW_CAPABILITIES,
    ]);
  });

  it('BP-ASSESSMENT-POLICY-001 admission: POST /academic/assessments/{id}/preview (feature-02 line 155) admits the policy grant holder', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    const request = req(STAFF);
    await expect(guardFor(db).canActivate(ctx(request))).resolves.toBe(true);
    // The guard narrows the request scope to the schools the grant covers.
    expect(request.organizationScope?.organizationIds).toEqual([SCHOOL_A]);
    // The administrator holds the policy capability; the teacher capability adds nothing.
    expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
      'BP-ASSESSMENT-POLICY-001',
    ]);
  });

  it('BP-ASSESSMENT-POLICY-001 admission: POST /academic/assessments/{id}/preview (feature-02 line 155) admits the teacher grant for the assigned subject/cohort only', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'teacher',
      granted_by: ADMIN,
    });
    const request = req(STAFF_2);
    await expect(guardFor(db).canActivate(ctx(request))).resolves.toBe(true);
    expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
      'BP-GRADE-DRAFT-001',
    ]);
    // feature-02 line 122: a teacher previews definitions for the assigned subject/cohort, so
    // the admitting teacher grant must not widen the read to the whole school leaf.
    const actor = assessmentReadActor({
      user: { sub: STAFF_2 },
      schoolCapabilityGrants: request.schoolCapabilityGrants,
    });
    expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(false);
  });

  it('BP-ASSESSMENT-POLICY-001 admission: POST /academic/assessments/{id}/preview (feature-02 line 155) refuses a grant that holds neither capability', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'finance_preparer',
      granted_by: ADMIN,
    });
    await expect(
      guardFor(db).canActivate(ctx(req(STAFF_2))),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
