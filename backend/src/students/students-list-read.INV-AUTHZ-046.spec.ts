/**
 * INV-AUTHZ-046: GET /students is the supporting read-back of
 * BP-LEARNER-ONBOARD-BATCH-001 — the learner the administrator just committed
 * must appear in the student list. The admission is additive and bound to that
 * ONE operation and the schools of its live grant(s): a label caller keeps
 * exactly its today scope, a grant-only caller (no user_roles row) reads only
 * its own granted schools, and impersonated grant use is refused.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit tenant and
 * school predicates asserted here are the only isolation on this path.
 */
import { ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { validate } from 'class-validator';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  grantStoreFake,
  matches,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import { ListStudentsQueryDto } from './dto/list-students-query.dto';
import { StudentsCoreService } from './students-core.service';
import { StudentsController } from './students.controller';
import { STUDENT_LIST_READ_CAPABILITY } from './students-list-read.decorator';
import { StudentsListReadGuard } from './students-list-read.guard';
import { StudentsService } from './students.service';

type Row = Record<string, unknown>;

function learner(id: string, organizationId: string): Row {
  return {
    id,
    tenant_id: TENANT_A,
    organization_id: organizationId,
    deleted_at: null,
    admission_number: id,
    first_name: 'Learner',
    last_name: id,
    current_status: 'enrolled',
    updated_at: new Date('2026-11-23T10:00:00Z'),
  };
}

const OWN = learner('learner-own-school', SCHOOL_A);
const SIBLING = learner('learner-sibling-school', SCHOOL_A2);

/**
 * The students delegate over a fixed row set, evaluating the same WHERE the
 * service sends (the shared matcher understands tenant/school/`in`/OR/AND).
 */
function studentsDelegate(rows: Row[]) {
  return {
    findMany: jest.fn(
      async (args: { where?: Row; skip?: number; take?: number }) => {
        const hit = rows.filter((row) => matches(row, args?.where));
        const skip = args?.skip ?? 0;
        return hit.slice(skip, skip + (args?.take ?? 1000));
      },
    ),
    count: jest.fn(
      async (args: { where?: Row }) =>
        rows.filter((row) => matches(row, args?.where)).length,
    ),
    findFirst: jest.fn(
      async (args: { where?: Row }) =>
        rows.filter((row) => matches(row, args?.where)).at(-1) ?? null,
    ),
  };
}

function fixture({
  label = false,
  grants = [{ organization_id: SCHOOL_A, role: 'school_administrator' }],
  impersonated = false,
  rows = [OWN, SIBLING],
  studentsRows = 0,
}: {
  label?: boolean;
  grants?: { organization_id: string; role: string }[];
  impersonated?: boolean;
  rows?: Row[];
  studentsRows?: number;
} = {}) {
  const students = Array.from({ length: studentsRows }, (_, i) => ({
    ...learner(`learner-${String(i + 1).padStart(4, '0')}`, SCHOOL_A),
    admission_number: `ADM-${String(i + 1).padStart(4, '0')}`,
  }));
  const db = grantStoreFake();
  for (const grant of grants) seedGrant(db, grant);
  const delegate = studentsDelegate([...rows, ...students]);
  const prisma = Object.assign(db, {
    students: delegate,
    tenants: { findUnique: jest.fn(async () => ({ timezone: 'UTC' })) },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) =>
      fn({ students: delegate }),
    ),
  });
  const req: RoleScopedRequest = {
    user: {
      sub: ADMIN,
      tenant_id: TENANT_A,
      ...(impersonated ? { actorSub: 'support' } : {}),
    },
  };
  const snapshot: RequestAuthorizationSnapshot = {
    kind: 'request',
    subjectId: ADMIN,
    tenantId: TENANT_A,
    leafSchoolId: SCHOOL_A2,
    userActive: true,
    tenantActive: true,
    subscriptionActive: true,
    assurance: 'aal2',
    revoked: false,
    capabilities: new Set(),
    takenAt: new Date().toISOString(),
    sessionId: null,
    principalTenantId: TENANT_A,
    profile: {
      found: true,
      status: 'active',
      tenantId: TENANT_A,
      organizationId: SCHOOL_A2,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    // The grant-only caller of OWNER-GRANT-001 holds NO user_roles row.
    roleRows: label ? [{ role: 'admin', organization_id: SCHOOL_A2 }] : [],
    mfa: { requireMfa: false, factor: null, sessionProven: true },
    sessionRevoked: false,
  };
  attachSnapshot(req, snapshot);
  const context = {
    getHandler: () => StudentsController.prototype.findAll,
    getClass: () => StudentsController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const guard = new StudentsListReadGuard(new Reflector(), prisma as never);
  const service = new StudentsService(
    new StudentsCoreService(prisma as never),
    {} as never,
    {} as never,
  );
  const controller = new StudentsController(service);
  return { db, prisma, req, context, guard, service, controller };
}

/** The single students query the service issued. */
function listWhere(prisma: { students: { findMany: jest.Mock } }): Row {
  return prisma.students.findMany.mock.calls[0][0].where as Row;
}

function query(over: Partial<ListStudentsQueryDto> = {}): ListStudentsQueryDto {
  return Object.assign(new ListStudentsQueryDto(), over);
}

describe('INV-AUTHZ-046 student list: additive read-back admission', () => {
  it('INV-AUTHZ-046 a grant-only school administrator reads the learners of its own school', async () => {
    const { req, context, guard, service } = fixture();
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.studentsListGrantSchools).toEqual([SCHOOL_A]);
    const page = await service.findAll({
      userId: ADMIN,
      tenantId: req.user.tenant_id as string,
      page: 1,
      limit: 25,
      organizationScope: req.organizationScope,
      authorizedRoleRows: req.authorizedRoleRows,
      grantedSchoolIds: req.studentsListGrantSchools,
    });
    expect(page.data.map((row) => row.admission_number)).toEqual([
      OWN.admission_number,
    ]);
  });

  it('INV-AUTHZ-046 a sibling school row is absent from the grant-only list', async () => {
    const { req, context, guard, service, prisma } = fixture();
    await guard.canActivate(context);
    const page = await service.findAll({
      userId: ADMIN,
      tenantId: req.user.tenant_id as string,
      page: 1,
      limit: 100,
      grantedSchoolIds: req.studentsListGrantSchools,
    });
    expect(listWhere(prisma)).toEqual({
      tenant_id: TENANT_A,
      deleted_at: null,
      organization_id: { in: [SCHOOL_A] },
    });
    const ids = page.data.map((row) => row.id);
    expect(ids).toEqual([OWN.id]);
    expect(ids).not.toContain(SIBLING.id);
  });

  it('INV-AUTHZ-046 a live grant of an unrelated operation is refused', async () => {
    const { context, guard, prisma } = fixture({
      grants: [{ organization_id: SCHOOL_A, role: 'teacher' }],
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 a label caller keeps exactly its own scope and never unions grant schools', async () => {
    const { req, context, guard, service, prisma, db } = fixture({
      label: true,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    // The label path never publishes a granted school, even though a live grant
    // for BP-LEARNER-ONBOARD-BATCH-001 exists in the sibling school.
    expect(req.studentsListGrantSchools).toBeUndefined();
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
    await service.findAll({
      userId: ADMIN,
      tenantId: req.user.tenant_id as string,
      page: 1,
      limit: 25,
      organizationScope: req.organizationScope,
      authorizedRoleRows: req.authorizedRoleRows,
      grantedSchoolIds: req.studentsListGrantSchools,
    });
    expect(listWhere(prisma)).toEqual({
      tenant_id: TENANT_A,
      deleted_at: null,
      organization_id: { in: [SCHOOL_A2] },
    });
  });

  it('INV-AUTHZ-046 an impersonated request is refused even with label and grant', async () => {
    const { context, guard, prisma } = fixture({
      label: true,
      impersonated: true,
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(prisma.access_grants.findMany).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 admission creates no role label and no grant fact', async () => {
    const { context, guard, db } = fixture();
    await guard.canActivate(context);
    expect('user_roles' in db).toBe(false);
    expect(db.access_grants.create).not.toHaveBeenCalled();
    expect(db.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 the additive guard is wired only to the student list and its aggregate', () => {
    for (const handler of ['findAll', 'getStats'] as const) {
      expect(
        Reflect.getMetadata(
          GUARDS_METADATA,
          StudentsController.prototype[handler],
        ),
      ).toContain(StudentsListReadGuard);
      expect(
        Reflect.getMetadata(
          'schoolGrantCapability',
          StudentsController.prototype[handler],
        ),
      ).toEqual([STUDENT_LIST_READ_CAPABILITY]);
    }
    for (const handler of ['countStudents', 'findOne', 'create'] as const) {
      expect(
        Reflect.getMetadata(
          GUARDS_METADATA,
          StudentsController.prototype[handler],
        ),
      ).not.toContain(StudentsListReadGuard);
    }
  });

  it('INV-AUTHZ-046 the page aggregate of a grant-only caller counts its own school only', async () => {
    const { req, context, guard, controller } = fixture();
    await guard.canActivate(context);
    const stats = await controller.getStats(req);
    expect(stats.total).toBe(1);
  });

  it('INV-AUTHZ-046 the controller carries the granted schools into the list and the aggregate', async () => {
    const { req, context, guard, controller, service, prisma } = fixture();
    await guard.canActivate(context);
    const spy = jest.spyOn(service, 'findAll');
    await controller.findAll(req, query());
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ grantedSchoolIds: [SCHOOL_A] }),
    );
    await controller.getStats(req);
    expect(prisma.students.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT_A,
          deleted_at: null,
          organization_id: { in: [SCHOOL_A] },
        },
      }),
    );
  });
});

describe('INV-AUTHZ-046 student list: bounds', () => {
  it('INV-AUTHZ-046 more than 100 learners pages one bounded page and reports the remainder', async () => {
    const { req, context, guard, service } = fixture({
      rows: [],
      studentsRows: 101,
    });
    await guard.canActivate(context);
    const page = await service.findAll({
      userId: ADMIN,
      tenantId: req.user.tenant_id as string,
      page: 1,
      limit: 100,
      grantedSchoolIds: req.studentsListGrantSchools,
    });
    expect(page.data).toHaveLength(100);
    expect(page.meta).toMatchObject({ total: 101, limit: 100, hasMore: true });
  });

  it('INV-AUTHZ-046 the list DTO refuses a page size above 100', async () => {
    expect(query().limit).toBe(25);
    const errors = await validate(query({ limit: 101 }));
    expect(errors.map((error) => error.property)).toContain('limit');
  });
});
