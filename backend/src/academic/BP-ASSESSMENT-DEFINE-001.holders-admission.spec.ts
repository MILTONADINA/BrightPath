import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import {
  SchoolCapabilityGuard,
  SCHOOL_CAPABILITY_KEY,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  SCHOOL_A,
  SCHOOL_A2,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { AcademicAssessmentAssignmentsController } from './academic-assessment-assignments.controller';
import {
  assessmentReadActor,
  isSchoolWideReader,
} from './assessment-read-actor.helper';

/**
 * GET /academic/assessment-assignments/holders admission (BP-ASSESSMENT-POLICY-001 or
 * BP-ASSESSMENT-DEFINE-001; OWNER-GRANT-001). The responsible-actor picker of the definition form
 * is read by the invited school administrator, who holds the grant and no user_roles label, so the
 * route is admitted by the catalogue grant and never by a role label.
 */
const C = AcademicAssessmentAssignmentsController;
const handler = C.prototype.holders;
const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (req: SchoolCapabilityRequest) =>
  new ExecutionContextHost([req], C, handler);
const req = (
  sub: string,
  organizationId = SCHOOL_A,
): SchoolCapabilityRequest => ({
  user: { sub, tenant_id: TENANT_A },
  query: { organization_id: organizationId },
});

describe('BP-ASSESSMENT-DEFINE-001 / BP-ASSESSMENT-POLICY-001 holders admission by catalogue grant', () => {
  it('BP-ASSESSMENT-DEFINE-001: GET /academic/assessment-assignments/holders declares the grant, not @Roles', () => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    expect(Reflect.getMetadata(SKIP_ROLES_KEY, handler)).toBe(true);
    expect(Reflect.getMetadata(SCHOOL_CAPABILITY_KEY, handler)).toEqual([
      'BP-ASSESSMENT-POLICY-001',
      'BP-ASSESSMENT-DEFINE-001',
    ]);
    expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(
      SchoolCapabilityGuard,
    );
  });

  it('BP-ASSESSMENT-DEFINE-001: a grant-only administrator is admitted and scoped to the grant school only', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    const request = req(STAFF);
    await expect(guardFor(db).canActivate(ctx(request))).resolves.toBe(true);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [SCHOOL_A],
    });
    expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
      'BP-ASSESSMENT-POLICY-001',
      'BP-ASSESSMENT-DEFINE-001',
    ]);
    // The holders read is school-wide for the grant leaf only (no role row is consulted).
    const actor = assessmentReadActor({
      user: { sub: STAFF },
      schoolCapabilityGrants: request.schoolCapabilityGrants,
    });
    expect(actor.roleRows).toEqual([]);
    expect(isSchoolWideReader(actor, SCHOOL_A)).toBe(true);
    expect(isSchoolWideReader(actor, SCHOOL_A2)).toBe(false);
    // Naming a sibling school of the same tenant is refused at the guard.
    await expect(
      guardFor(db).canActivate(ctx(req(STAFF, SCHOOL_A2))),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-ASSESSMENT-DEFINE-001: a label-only principal with no grant is refused', async () => {
    const db = grantStoreFake();
    const request: SchoolCapabilityRequest & { roleRows: unknown[] } = {
      ...req(STAFF),
      roleRows: [{ role: 'admin', organization_id: null }],
    };
    await expect(guardFor(db).canActivate(ctx(request))).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(request.organizationScope).toBeUndefined();
  });

  it('BP-ASSESSMENT-DEFINE-001: a holder of an unrelated capability is refused', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF_2,
      role: 'teacher',
      granted_by: ADMIN,
    });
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
