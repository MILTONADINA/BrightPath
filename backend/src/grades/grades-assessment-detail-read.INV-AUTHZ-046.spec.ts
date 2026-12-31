/**
 * INV-AUTHZ-046: GET /grades/assessments/:id/detail is the publication review
 * workspace's read-back — the grant-only school administrator (a live
 * BP-GRADE-APPROVE-001 grant and no user_roles row) approves a submission and
 * opens the workspace, which reads this detail endpoint
 * (apps/portal/src/pages/grades/AssessmentDetail.tsx via
 * fetchAssessmentWithRelations). Before this admission it was label-gated only
 * and answered 403 "Couldn't load assessment".
 *
 * The admission is additive and bound to the publication duties and their
 * granted schools: a label caller keeps exactly its today scope, a grant-only
 * caller reads only the assessment whose parent class is in its own granted
 * schools, and impersonated grant use is refused.
 *
 * Prisma runs as service_role and BYPASSES RLS, so the explicit tenant and
 * school predicates asserted here are the only isolation on this path.
 */
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { ASSESSMENT_LIST_READ_CAPABILITIES } from '../auth/role-grants/role-grant-module-adapters';
import { SCHOOL_CAPABILITY_KEY } from '../auth/role-grants/school-capability.guard';
import type { RequestAuthorizationSnapshot } from '../auth/request-authorization-snapshot.helper';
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
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradeAssessmentDetailReadGuard } from './grades-assessment-detail-read.guard';
import { GradesVerificationController } from './grades-verification.controller';

type Row = Record<string, unknown>;
type DescribeArgs = { where?: Row; take?: number };

function assessment(id: string, classSchool: string): Row {
  return {
    id,
    tenant_id: TENANT_A,
    name: `Assessment ${id}`,
    type: 'exam',
    max_marks: 100,
    passing_marks: 50,
    class_section_id: `section-${id}`,
    subject_id: `subject-${id}`,
    status: 'submitted',
    class_organization_id: classSchool,
    classes: { name: `Class of ${classSchool}` },
    subjects: { name: 'Mathematics' },
    terms: { name: 'Term 1' },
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
      const schoolIn = (is.organization_id as { in?: string[] } | undefined)
        ?.in;
      // A clause without a school predicate is a tenant-only read.
      if (!schoolIn) return true;
      return schoolIn.includes(row.class_organization_id as string);
    }
    if (cond !== null && typeof cond === 'object' && 'in' in (cond as object)) {
      return ((cond as { in: unknown[] }).in ?? []).includes(row[key]);
    }
    return row[key] === cond;
  });
}

/** The two reads the detail service issues against `assessments`. */
function assessmentsDelegate(rows: Row[]) {
  const findFirst = jest.fn(async (args: DescribeArgs) => {
    const hit = rows.find((row) => matchesAssessment(row, args?.where ?? {}));
    return hit ?? null;
  });
  return { findFirst };
}

function gradesDelegate() {
  // Empty cohort: the statistics aggregate short-circuits on count 0.
  return {
    aggregate: jest.fn(async () => ({
      _count: 0,
      _avg: { marks_obtained: null },
      _max: { marks_obtained: null },
      _min: { marks_obtained: null },
    })),
    count: jest.fn(async () => 0),
  };
}

function classesDelegate(rows: Row[]) {
  // `classes.findFirst({ where: { id: class_section_id, tenant_id } })`
  const classes = rows.map((row) => ({
    id: row.class_section_id,
    tenant_id: row.tenant_id,
    class_organization_id: row.class_organization_id,
  }));
  return {
    findFirst: jest.fn(async (args: DescribeArgs) => {
      const hit = classes.find((row) => matches(row, args?.where ?? {}));
      return hit
        ? {
            id: hit.id,
            tenant_id: hit.tenant_id,
            organization_id: hit.class_organization_id,
          }
        : null;
    }),
  };
}

function fixture({
  label = false,
  grants = [{ organization_id: SCHOOL_A, role: 'school_administrator' }],
  impersonated = false,
  rows = [OWN, SIBLING],
}: {
  label?: boolean;
  grants?: { organization_id: string; role: string }[];
  impersonated?: boolean;
  rows?: Row[];
} = {}) {
  const db = grantStoreFake();
  for (const grant of grants) seedGrant(db, grant);
  const prisma = Object.assign(db, {
    assessments: assessmentsDelegate(rows),
    classes: classesDelegate(rows),
    grades: gradesDelegate(),
    // FR-021: the list and detail also read definitions; this school has none.
    assessment_definitions: {
      count: jest.fn(async () => 0),
      findMany: jest.fn(async () => []),
      findFirst: jest.fn(async () => null),
    },
    // The grant-only caller of OWNER-GRANT-001 holds NO user_roles row.
    user_roles: {
      findMany: jest.fn(async () =>
        label ? [{ role: 'admin', organization_id: SCHOOL_A }] : [],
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
    leafSchoolId: SCHOOL_A,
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
      organizationId: SCHOOL_A,
      mustChangePassword: false,
      updatedAtMs: null,
    },
    tenantState: {
      found: true,
      status: 'active',
      isActive: true,
      inactive: false,
    },
    roleRows: label ? [{ role: 'admin', organization_id: SCHOOL_A }] : [],
    mfa: { requireMfa: false, factor: null, sessionProven: true },
    sessionRevoked: false,
  };
  attachSnapshot(req, snapshot);
  const context = {
    getHandler: () =>
      GradesVerificationController.prototype.getAssessmentDetail,
    getClass: () => GradesVerificationController,
    switchToHttp: () => ({ getRequest: () => req }),
  } as never;
  const guard = new GradeAssessmentDetailReadGuard(
    new Reflector(),
    prisma as never,
  );
  const assessments = new GradesAssessmentsService(
    prisma as never,
    {} as never,
  );
  const detail = new GradesAssessmentDetailService(
    prisma as never,
    assessments,
  );
  const controller = new GradesVerificationController({} as never, detail);
  return { db, prisma, req, context, guard, controller };
}

/** The where-clause of the detail row query (the guard read, when there is one, comes first). */
function detailWhere(prisma: { assessments: { findFirst: jest.Mock } }): Row {
  const calls = prisma.assessments.findFirst.mock.calls;
  return calls[calls.length - 1][0].where as Row;
}

describe('INV-AUTHZ-046 assessment detail: the duties it is bound to', () => {
  it('INV-AUTHZ-046 the detail read is bound to approve/publish/correct/withdraw and to nothing else', () => {
    const declared = Reflect.getMetadata(
      SCHOOL_CAPABILITY_KEY,
      GradesVerificationController.prototype.getAssessmentDetail,
    ) as readonly string[];
    expect([...declared].sort()).toEqual(
      [
        'BP-GRADE-APPROVE-001',
        'BP-GRADE-PUBLISH-001',
        'BP-GRADE-CORRECT-001',
        'BP-GRADE-WITHDRAW-001',
      ].sort(),
    );
    // Derived from the closed operation map, not restated: one set, not two.
    expect(declared).toEqual(ASSESSMENT_LIST_READ_CAPABILITIES);
    expect(declared).not.toContain('BP-GRADE-DRAFT-001');
    expect(declared).not.toContain('BP-GRADE-SUBMIT-001');
  });

  it('INV-AUTHZ-046 the additive guard is wired only to the detail read', () => {
    expect(
      Reflect.getMetadata(
        GUARDS_METADATA,
        GradesVerificationController.prototype.getAssessmentDetail,
      ),
    ).toContain(GradeAssessmentDetailReadGuard);
    for (const handler of [
      'verifyAsHOD',
      'verifyAsExamOfficer',
      'releaseGrades',
      'rejectAssessment',
      'importGrades',
    ] as const) {
      const guards =
        Reflect.getMetadata(
          GUARDS_METADATA,
          GradesVerificationController.prototype[handler],
        ) ?? [];
      expect(guards).not.toContain(GradeAssessmentDetailReadGuard);
    }
  });
});

describe('INV-AUTHZ-046 assessment detail: admission', () => {
  it('INV-AUTHZ-046 a grant-only school administrator reads the detail of its own school', async () => {
    const { req, context, guard, controller, prisma } = fixture();
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.gradesAssessmentDetailGrantSchools).toEqual([SCHOOL_A]);
    const detail = await controller.getAssessmentDetail(OWN.id as string, req);
    expect(detail).toMatchObject({
      id: OWN.id,
      name: OWN.name,
      class_name: `Class of ${SCHOOL_A}`,
      subject_name: 'Mathematics',
      grade_count: 0,
    });
    // Explicit tenant AND school predicate on the read itself.
    expect(detailWhere(prisma)).toEqual({
      id: OWN.id,
      tenant_id: TENANT_A,
      classes: {
        is: { tenant_id: TENANT_A, organization_id: { in: [SCHOOL_A] } },
      },
    });
    // No role read on the grant path: the grant is the authority.
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('INV-AUTHZ-046 a sibling school assessment is not found for the grant-only caller', async () => {
    const { req, context, guard, controller } = fixture();
    await guard.canActivate(context);
    await expect(
      controller.getAssessmentDetail(SIBLING.id as string, req),
    ).rejects.toBeInstanceOf(NotFoundException);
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
});

describe('INV-AUTHZ-046 assessment detail: the label path is unchanged', () => {
  it('INV-AUTHZ-046 a label caller keeps exactly its own scope and never unions grant schools', async () => {
    const { req, context, guard, controller, prisma, db } = fixture({
      label: true,
    });
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(req.gradesAssessmentDetailGrantSchools).toBeUndefined();
    expect(db.access_grants.findMany).not.toHaveBeenCalled();
    await controller.getAssessmentDetail(OWN.id as string, req);
    const calls = prisma.assessments.findFirst.mock.calls;
    // The label admission keeps its own role-derived school scope...
    expect(calls).toHaveLength(2);
    expect(calls[0][0].where).toEqual({
      id: OWN.id,
      tenant_id: TENANT_A,
      AND: [{ classes: { is: { organization_id: { in: [SCHOOL_A] } } } }],
    });
    const where = detailWhere(prisma);
    // ...and today's row query is id + tenant only. The school scope never
    // becomes a grant predicate, so a label caller's scope cannot widen.
    expect(where).toEqual({ id: OWN.id, tenant_id: TENANT_A });
    expect(JSON.stringify(where)).not.toContain(SCHOOL_A);
    // And the label caller's own school boundary still holds.
    await expect(
      controller.getAssessmentDetail(SIBLING.id as string, req),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('INV-AUTHZ-046 admission creates no role label and no grant fact', async () => {
    const { context, guard, db } = fixture();
    await guard.canActivate(context);
    expect(db.user_roles.findMany).not.toHaveBeenCalled();
    expect(db.access_grants.create).not.toHaveBeenCalled();
    expect(db.access_grant_events.create).not.toHaveBeenCalled();
  });
});

// The matcher above is what the school-predicate mutations are checked against.
describe('INV-AUTHZ-046 assessment detail: row matcher', () => {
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
