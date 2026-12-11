import {
  ForbiddenException,
  NotFoundException,
  type Type,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { attendanceSchoolScope } from '../attendance/attendance-configured-session-read.helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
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
import { requestRoleScope } from '../common/request-identity';
import { AcademicCalendarVersionController } from './academic-calendar-version.controller';

/**
 * BP-ACADEMIC-CALENDAR-001 admission (feature-31 FR-003, FR-004; list A row 15; OWNER-GRANT-001).
 * The invited school administrator holds a grant and no user_roles label, so every calendar route
 * is admitted by the catalogue grant (SchoolCapabilityGuard) and never by RolesGuard. The REAL
 * route metadata drives the REAL guard; the service school resolution then stays on the grant leaf.
 */
type Handler = (...args: never[]) => unknown;
const C = AcademicCalendarVersionController;
const ROUTES: Array<{ label: string; handler: Handler }> = [
  { label: 'POST /academic/calendars', handler: C.prototype.createDraft },
  { label: 'GET /academic/calendars', handler: C.prototype.list },
  {
    label: 'GET /academic/calendars/{id}/validation',
    handler: C.prototype.validation,
  },
  {
    label: 'POST /academic/calendars/{id}/publish',
    handler: C.prototype.publish,
  },
];

const guardFor = (db: ReturnType<typeof grantStoreFake>) =>
  new SchoolCapabilityGuard(new Reflector(), db as never);
const guardsOf = (controller: Type<unknown>, handler: Handler): unknown[] => [
  ...(Reflect.getMetadata(GUARDS_METADATA, controller) ?? []),
  ...(Reflect.getMetadata(GUARDS_METADATA, handler) ?? []),
];
const ctx = (handler: Handler, req: SchoolCapabilityRequest) =>
  new ExecutionContextHost([req], C, handler);
const req = (sub: string): SchoolCapabilityRequest => ({
  user: { sub, tenant_id: TENANT_A },
});

describe('BP-ACADEMIC-CALENDAR-001 admission by catalogue grant', () => {
  for (const route of ROUTES) {
    it(`BP-ACADEMIC-CALENDAR-001: ${route.label} declares the grant and no @Roles label`, () => {
      expect(Reflect.getMetadata(ROLES_KEY, route.handler)).toBeUndefined();
      const reflector = new Reflector();
      expect(
        reflector.getAllAndOverride(SCHOOL_CAPABILITY_KEY, [route.handler, C]),
      ).toEqual(['BP-ACADEMIC-CALENDAR-001']);
      expect(guardsOf(C, route.handler)).toContain(SchoolCapabilityGuard);
      expect(guardsOf(C, route.handler)).not.toContain(RolesGuard);
    });

    it(`BP-ACADEMIC-CALENDAR-001: ${route.label} admits a grant-only administrator, scoped to the grant school only`, async () => {
      const db = grantStoreFake();
      seedGrant(db, {
        principal_id: STAFF,
        role: 'school_administrator',
        granted_by: ADMIN,
      });
      const request = req(STAFF);
      await expect(
        guardFor(db).canActivate(ctx(route.handler, request)),
      ).resolves.toBe(true);
      expect(request.organizationScope).toEqual({
        tenantWide: false,
        organizationIds: [SCHOOL_A],
      });
      expect(request.schoolCapabilityGrants?.map((g) => g.capability)).toEqual([
        'BP-ACADEMIC-CALENDAR-001',
      ]);
      // The service resolves its school from that scope: the grant leaf, never a sibling.
      await expect(
        attendanceSchoolScope(
          db as never,
          STAFF,
          TENANT_A,
          requestRoleScope(request),
        ),
      ).resolves.toBe(SCHOOL_A);
      for (const profile of db.profiles.rows) {
        if (profile.id === STAFF) profile.organization_id = SCHOOL_A2;
      }
      await expect(
        attendanceSchoolScope(
          db as never,
          STAFF,
          TENANT_A,
          requestRoleScope(request),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it(`BP-ACADEMIC-CALENDAR-001: ${route.label} refuses a label-only principal with no grant`, async () => {
      const db = grantStoreFake();
      const request: SchoolCapabilityRequest & { roleRows: unknown[] } = {
        user: { sub: STAFF, tenant_id: TENANT_A },
        roleRows: [{ role: 'admin', organization_id: null }],
      };
      await expect(
        guardFor(db).canActivate(ctx(route.handler, request)),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(request.organizationScope).toBeUndefined();
    });

    it(`BP-ACADEMIC-CALENDAR-001: ${route.label} refuses a holder of an unrelated capability`, async () => {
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
        guardFor(db).canActivate(ctx(route.handler, req(STAFF_2))),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  }

  it('BP-ACADEMIC-CALENDAR-001: a grant in one school does not admit a request naming a sibling school', async () => {
    const db = grantStoreFake();
    seedGrant(db, {
      principal_id: STAFF,
      role: 'school_administrator',
      granted_by: ADMIN,
    });
    const request: SchoolCapabilityRequest = {
      user: { sub: STAFF, tenant_id: TENANT_A },
      query: { organization_id: SCHOOL_A2 },
    };
    await expect(
      guardFor(db).canActivate(ctx(C.prototype.list, request)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
