import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AcademicStructureController } from './academic-structure.controller';
import {
  SchoolCapabilityGuard,
  type SchoolCapabilityRequest,
} from '../auth/role-grants/school-capability.guard';
import {
  ADMIN,
  grantStoreFake,
  seedGrant,
  STAFF,
  STAFF_2,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { ROLES_KEY } from '../auth/roles.decorator';

/**
 * BP-ASSESSMENT-DEFINE-001 admission (FIRST_SCHOOL_PORTAL_V1 list A row 29, OWNER-GRANT-001,
 * CLAUDE.md rule 10): POST /academic/assessments admits the holder of the catalogue grant and
 * refuses a role label that lacks it. The REAL route metadata drives the REAL guard.
 */
const handler = AcademicStructureController.prototype.define;
const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const ctx = (req: SchoolCapabilityRequest): ExecutionContext =>
  ({
    getHandler: () => handler,
    getClass: () => AcademicStructureController,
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
    await expect(guardFor(db).canActivate(ctx(request))).resolves.toBe(true);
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
      guardFor(db).canActivate(ctx(req(STAFF_2))),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('BP-ASSESSMENT-DEFINE-001 list A row 29: the route no longer admits by @Roles label', () => {
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toBeUndefined();
    const change = AcademicStructureController.prototype.change;
    expect(Reflect.getMetadata(ROLES_KEY, change)).toBeDefined(); // sibling route untouched
  });
});
