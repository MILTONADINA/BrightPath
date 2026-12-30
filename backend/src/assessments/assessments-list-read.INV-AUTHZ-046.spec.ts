/**
 * INV-AUTHZ-046: GET /assessments is the input reference of the publication
 * duties — the review journey's "Manage publication" picker reads the
 * assessment whose publication the administrator manages. The admission is
 * additive and bound to those duties and their granted schools: a label caller
 * keeps exactly its today scope, a grant-only caller (no user_roles row) reads
 * only the assessments of its own granted schools, and impersonated grant use
 * is refused.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit tenant and
 * school predicates asserted here are the only isolation on this path.
 */
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
import {
  ASSESSMENT_LIST_READ_CAPABILITIES,
  academicPublicationListACapabilities,
} from '../auth/role-grants/role-grant-module-adapters';
import {
  ADMIN,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  grantStoreFake,
  matches,
  seedGrant,
} from '../auth/role-grants/role-grants.spec-helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AssessmentsReadController } from './assessments-read.controller';
import { AssessmentsService } from './assessments.service';
import { AssessmentListReadGuard } from './assessments-list-read.guard';

type Row = Record<string, unknown>;

function assessment(id: string, classSchool: string): Row {
  return {
    id,
    tenant_id: TENANT_A,
    class_section_id: `section-${id}`,
    subject_id: `subject-${id}`,
    status: 'submitted',
    type: 'exam',
    created_at: new Date('2026-11-20T10:00:00Z'),
    due_date: new Date('2026-11-20T00:00:00Z'),
    class_organization_id: classSchool,
  };
}

const OWN = assessment('assessment-own-school', SCHOOL_A);
const SIBLING = assessment('assessment-sibling-school', SCHOOL_A2);

/** The school an assessment inherits from its parent classes row. */
function matchesAssessment(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') {
      const clauses = cond as Row[];
      return (
        clauses.length > 0 && clauses.some((w) => matchesAssessment(row, w))
      );
    }
    if (key === 'AND')
      return (cond as Row[]).every((w) => matchesAssessment(row, w));
    if (key === 'classes') {
      const is = (cond as { is: Row }).is;
      if (is.tenant_id !== undefined && is.tenant_id !== row.tenant_id)
        return false;
      return ((is.organization_id as { in?: string[] }).in ?? []).includes(
        row.class_organization_id as string,
      );
    }
    if (cond !== null && typeof cond === 'object' && 'in' in (cond as object)) {
      return ((cond as { in: unknown[] }).in ?? []).includes(row[key]);
    }
    return row[key] === cond;
  });
}

function assessmentsDelegate(rows: Row[]) {
  return {
    findMany: jest.fn(async (args: { where?: Row; take?: number }) => {
      const hit = rows.filter((row) =>
        matchesAssessment(row, args?.where ?? {}),
      );
      return hit.slice(0, args?.take ?? 1000);
    }),
    count: jest.fn(
      async (args: { where?: Row }) =>
        rows.filter((row) => matchesAssessment(row, args?.where ?? {})).length,
    ),
  };
}

function fixture({
  label = false,
  grants = [{ organization_id: SCHOOL_A, role: 'school_administrator' }],
  impersonated = false,
  rows = [OWN, SIBLING],
  assessments = 0,
}: {
  label?: boolean;
  grants?: { organization_id: string; role: string }[];
  impersonated?: boolean;
  rows?: Row[];
  assessments?: number;
} = {}) {
  const extra = Array.from({ length: assessments }, (_, i) =>
    assessment(`assessment-${String(i + 1).padStart(4, '0')}`, SCHOOL_A),
  );
  const db = grantStoreFake();
  for (const grant of grants) seedGrant(db, grant);
  const delegate = assessmentsDelegate([...rows, ...extra]);
  const prisma = Object.assign(db, {
    assessments: delegate,
    // FR-021: the list and detail also read definitions; this school has none.
    assessment_definitions: {
      count: jest.fn(async () => 0),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
    },
    user_roles: {
      findMany: jest.fn(async () =>
        label ? [{ role: 'admin', organization_id: SCHOOL_A2 }] : [],
      ),
    },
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
    getHandler: () => AssessmentsReadController.prototype.findAll,
    getClass: () => AssessmentsReadController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const guard = new AssessmentListReadGuard(new Reflector(), prisma as never);
  const service = new AssessmentsService(prisma as never, {} as never);
  const controller = new AssessmentsReadController(service);
  return { db, prisma, req, context, guard, controller };
}

/** The single assessments query the list issued. */
function listWhere(prisma: { assessments: { findMany: jest.Mock } }): Row {
  return prisma.assessments.findMany.mock.calls[0][0].where as Row;
}

/** The 8 positional arguments of GET /assessments. */
function list(
  controller: AssessmentsReadController,
  req: RoleScopedRequest,
  limit = 100,
) {
  return controller.findAll(
    undefined,
    undefined,
    undefined,
    undefined,
    undefined,
    limit,
    undefined,
    req as never,
  );
}

describe('INV-AUTHZ-046 assessment list: the publication duties it is bound to', () => {
  it('INV-AUTHZ-046 the list is bound to approve/publish/correct/withdraw and to nothing else', () => {
    expect([...ASSESSMENT_LIST_READ_CAPABILITIES].sort()).toEqual(
      [
        'BP-GRADE-APPROVE-001',
        'BP-GRADE-PUBLISH-001',
        'BP-GRADE-CORRECT-001',
        'BP-GRADE-WITHDRAW-001',
      ].sort(),
    );
    // The teacher's drafting and submission duties do not read the picker.
    expect(ASSESSMENT_LIST_READ_CAPABILITIES).not.toContain(
      'BP-GRADE-DRAFT-001',
    );
    expect(ASSESSMENT_LIST_READ_CAPABILITIES).not.toContain(
      'BP-GRADE-SUBMIT-001',
    );
    // Derived, not restated: the set is exactly the union of the closed map.
    expect(
      academicPublicationListACapabilities('academic-publication.grade.decide'),
    ).toEqual(['BP-GRADE-APPROVE-001']);
  });
});

describe('INV-AUTHZ-046 assessment list: admission', () => {
  it('INV-AUTHZ-046 a grant-only school administrator lists the assessments of its own school', async () => {
    const { req, context, guard, controller, prisma } = fixture();
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.assessmentsListGrantSchools).toEqual([SCHOOL_A]);
    const page = await list(controller, req);
    expect(page.data.map((row) => row.id)).toEqual([OWN.id]);
    expect(listWhere(prisma)).toEqual({
      tenant_id: TENANT_A,
      OR: [
        {
          classes: {
            is: { tenant_id: TENANT_A, organization_id: { in: [SCHOOL_A] } },
          },
        },
      ],
    });
  });

  it('INV-AUTHZ-046 a sibling school assessment is absent from the grant-only list', async () => {
    const { req, context, guard, controller } = fixture();
    await guard.canActivate(context);
    const page = await list(controller, req);
    const ids = page.data.map((row) => row.id);
    expect(ids).toEqual([OWN.id]);
    expect(ids).not.toContain(SIBLING.id);
  });

  it('INV-AUTHZ-046 a live grant of an unrelated operation (teacher draft/submit) is refused', async () => {
    const { context, guard } = fixture({
      grants: [{ organization_id: SCHOOL_A, role: 'teacher' }],
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('INV-AUTHZ-046 finance grants (fee/finance rows) are not publication duties', async () => {
    const { context, guard } = fixture({
      grants: [{ organization_id: SCHOOL_A, role: 'finance_preparer' }],
    });
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('INV-AUTHZ-046 a label caller keeps exactly its own scope and never unions grant schools', async () => {
    const { req, context, guard, controller, prisma, db } = fixture({
      label: true,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.assessmentsListGrantSchools).toBeUndefined();
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
    await list(controller, req);
    const where = listWhere(prisma);
    expect(where).toEqual({
      tenant_id: TENANT_A,
      OR: [
        {
          AND: [{ classes: { is: { organization_id: { in: [SCHOOL_A2] } } } }],
        },
      ],
    });
    expect(JSON.stringify(where)).not.toContain(SCHOOL_A);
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
    expect(db.user_roles.findMany).not.toHaveBeenCalled();
    expect(db.access_grants.create).not.toHaveBeenCalled();
    expect(db.access_grant_events.create).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 the additive guard is wired only to the assessment list read', () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        AssessmentsReadController.prototype.findAll,
      ),
    ).toContain(AssessmentListReadGuard);
    for (const handler of ['findOne', 'getStatistics', 'findGrades'] as const) {
      expect(
        Reflect.getMetadata(
          GUARDS_METADATA,
          AssessmentsReadController.prototype[handler],
        ),
      ).not.toContain(AssessmentListReadGuard);
    }
  });
});

describe('INV-AUTHZ-046 assessment list: bounds', () => {
  it('INV-AUTHZ-046 more than 100 assessments pages one bounded page and reports the remainder', async () => {
    const { req, context, guard, controller } = fixture({
      rows: [],
      assessments: 101,
    });
    await guard.canActivate(context);
    const page = await list(controller, req, 100);
    expect(page.data).toHaveLength(100);
    expect(page.meta).toMatchObject({ total: 101, limit: 100, hasMore: true });
    expect(page.meta.nextCursor).not.toBeNull();
  });

  it('INV-AUTHZ-046 a page size above 100 is refused before any query', async () => {
    const { req, context, guard, controller, prisma } = fixture();
    await guard.canActivate(context);
    await expect(list(controller, req, 101)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.assessments.findMany).not.toHaveBeenCalled();
  });
});

// The matcher above is shared with the students spec's semantics; keep it honest.
describe('INV-AUTHZ-046 assessment list: row matcher', () => {
  it('INV-AUTHZ-046 the fake evaluates the school predicate it is given', () => {
    expect(
      matchesAssessment(OWN, {
        classes: { is: { organization_id: { in: [SCHOOL_A] } } },
      }),
    ).toBe(true);
    expect(
      matchesAssessment(SIBLING, {
        classes: { is: { organization_id: { in: [SCHOOL_A] } } },
      }),
    ).toBe(false);
    expect(matches(OWN, { tenant_id: TENANT_A })).toBe(true);
  });
});
