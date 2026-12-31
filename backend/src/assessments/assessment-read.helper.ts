import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { usageCounterNumber } from '../finance/usage-counter-value.helper';
import {
  NOT_CONFIGURED_PASS_STATISTICS,
  resolveAssessmentPassThreshold,
} from './assessment-pass-threshold.helper';
import { AssessmentStatisticsResponseDto } from './dto/assessment-statistics-response.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { assertCanMutateAssessment } from './assessment-ownership';
import { assertHodOwnsSubject } from '../grades/hod-department-guard';
import { resolveActorCapabilityOrganizationScope } from '../common/organization-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { loadEffectiveTeachingAssignments } from '../teacher/teacher-effective-assignment.helper';
import { requireAssessmentSoftDeleteSchema } from './assessment-soft-delete.proxy';
import { withDefinitions } from './assessment-definition-list.helper';

export interface AssessmentReadCaller {
  userId: string;
  roles?: string[];
  /**
   * INV-AUTHZ-046: the schools of the ONE live publication-duty grant that
   * admitted the LIST read (a grant-only caller holds no user_roles row). Set
   * only by the list's additive guard; the detail reads never carry it, so
   * their scope is unchanged.
   */
  grantedSchoolIds?: readonly string[];
  /**
   * INV-AUTHZ-046: the schools of the live teacher grant that admitted the
   * BY-ID read (a grant-only teacher). The read is then narrowed to the
   * classes and subjects the teacher is assigned to.
   */
  teacherGrantSchools?: readonly string[];
}

export interface AssessmentReadFilters {
  classId?: string;
  termId?: string;
  subjectId?: string;
  status?: string;
  type?: string;
  limit?: number;
  after?: string;
}

const TENANT_WIDE_ROLES = [
  'admin',
  'school_admin',
  'principal',
  'deputy_principal',
  'owner',
  'org_admin',
  'platform_admin',
  'exam_officer',
  'deputy_academics',
];
const TEACHING_ROLES = ['teacher', 'class_teacher'];
const HOD_ROLES = ['hod', 'hod_tvet'];

function hasAny(roles: string[] | undefined, allowed: string[]): boolean {
  return (roles ?? []).some((role) => allowed.includes(role));
}

function boundedLimit(limit = 100): number {
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new BadRequestException('limit must be an integer from 1 to 100');
  }
  return limit;
}

/**
 * Assessments inherit their school from the parent `classes` row. Keep the
 * role that authorizes this read paired with that row's organization; an
 * unrelated role in another school must not widen the result.
 */
export async function assessmentOrganizationScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  caller?: AssessmentReadCaller,
  capabilityRoles: readonly string[] = caller?.roles ?? [],
): Promise<Prisma.assessmentsWhereInput> {
  if (!caller) return {};
  if (!caller.userId) throw new ForbiddenException('Missing caller identity');
  // FR-009.b: a caller with no role is refused by the scope read, never
  // tenant-wide.
  const scope = await resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    caller.userId,
    capabilityRoles,
  );
  return assessmentScopeWhereForOrganizations(scope);
}

/** The school predicate for one resolved capability scope (no scope = none). */
function assessmentScopeWhereForOrganizations(
  scope: ActorOrganizationScope,
): Prisma.assessmentsWhereInput {
  if (scope.tenantWide) return {};
  return {
    AND: [
      {
        classes: {
          is: { organization_id: { in: scope.organizationIds } },
        },
      },
    ],
  };
}

/**
 * INV-AUTHZ-046: the school predicate of a read admitted by a live publication
 * duty. An assessment inherits its school from the parent classes row, so the
 * relation carries the explicit tenant AND school predicate (service_role
 * bypasses RLS). A class of another tenant never matches.
 */
function grantedSchoolsScopeWhere(
  tenantId: string,
  organizationIds: readonly string[],
): Prisma.assessmentsWhereInput {
  return {
    classes: {
      is: {
        tenant_id: tenantId,
        organization_id: { in: [...organizationIds].sort() },
      },
    },
  };
}

async function readScope(
  prisma: PrismaService,
  tenantId: string,
  caller: AssessmentReadCaller,
): Promise<Prisma.assessmentsWhereInput> {
  if (!caller.userId) throw new ForbiddenException('Missing caller identity');
  const allowed: Prisma.assessmentsWhereInput[] = [];
  // INV-AUTHZ-046: a grant-only caller holds NO user_roles row, so it has no
  // role-derived scope. It is admitted only by a live grant of a publication
  // duty, whose schools the guard published; nothing outside them is read.
  // No label caller carries grantedSchoolIds, so their clauses below are unchanged.
  if (caller.grantedSchoolIds?.length) {
    allowed.push(grantedSchoolsScopeWhere(tenantId, caller.grantedSchoolIds));
  }
  if (hasAny(caller.roles, TENANT_WIDE_ROLES)) {
    const privilegedWhere = await assessmentOrganizationScopeWhere(
      prisma,
      tenantId,
      caller,
      TENANT_WIDE_ROLES,
    );
    if (Object.keys(privilegedWhere).length === 0) {
      return { tenant_id: tenantId };
    }
    allowed.push(privilegedWhere);
  }

  if (hasAny(caller.roles, TEACHING_ROLES)) {
    // INV-AUTHZ-021: list scope admits the same effective relationship as the
    // detail/mutate path (class_subjects UNION current active timetable entries).
    const teachingScope = await resolveActorCapabilityOrganizationScope(
      prisma,
      tenantId,
      caller.userId,
      TEACHING_ROLES,
    );
    const teachingWhere = assessmentScopeWhereForOrganizations(teachingScope);
    const assignments = await loadEffectiveTeachingAssignments(
      prisma,
      tenantId,
      caller.userId,
      teachingScope,
    );
    for (const assignment of assignments) {
      // A null parent class is not a relationship to any class: never turn it
      // into `class_section_id IS NULL`, which would list other teachers'
      // unlinked assessments. The detail path fails closed on this too.
      if (!assignment.parentClassId) continue;
      allowed.push({
        ...teachingWhere,
        class_section_id: assignment.parentClassId,
        subject_id: assignment.subjectId,
      });
    }
  }

  if (hasAny(caller.roles, HOD_ROLES)) {
    const hodWhere = await assessmentOrganizationScopeWhere(
      prisma,
      tenantId,
      caller,
      HOD_ROLES,
    );
    const subjects = await prisma.assessments.findMany({
      // prisma-scan-allow-unbounded: distinct subject inventory used only to
      // build the HOD authorization predicate, never returned as list data.
      where: { tenant_id: tenantId, ...hodWhere },
      distinct: ['subject_id'],
      select: { subject_id: true },
    });
    for (const { subject_id: subjectId } of subjects) {
      try {
        await assertHodOwnsSubject(prisma, {
          userId: caller.userId,
          tenantId,
          subjectId,
          roles: (caller.roles ?? []).filter((role) =>
            HOD_ROLES.includes(role),
          ),
        });
        allowed.push({ ...hodWhere, subject_id: subjectId });
      } catch (error) {
        if (!(error instanceof ForbiddenException)) throw error;
      }
    }
  }

  return {
    tenant_id: tenantId,
    OR: allowed.length ? allowed : [{ id: { in: [] } }],
  };
}

/** Complete write-equivalent assessment scope for list/picker consumers. */
export function assessmentReadScopeWhere(
  prisma: PrismaService,
  tenantId: string,
  caller: AssessmentReadCaller,
): Promise<Prisma.assessmentsWhereInput> {
  return readScope(prisma, tenantId, caller);
}

export async function assertAssessmentReadable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller: AssessmentReadCaller,
) {
  if (!caller.userId) throw new ForbiddenException('Missing caller identity');
  const organizationWhere = await assessmentOrganizationScopeWhere(
    prisma,
    tenantId,
    caller,
  );
  const assessment = await prisma.assessments.findFirst({
    where: { id, tenant_id: tenantId, ...organizationWhere },
    select: { id: true, class_section_id: true, subject_id: true },
  });
  if (!assessment) {
    throw new NotFoundException(`Assessment with ID ${id} not found`);
  }
  await assertCanMutateAssessment(
    prisma,
    assessment,
    tenantId,
    caller.userId,
    caller.roles,
  );
  return assessment;
}

/**
 * INV-AUTHZ-046: GET /grades/assessments/:id/detail is the read-back of the
 * publication review workspace (the approver opens the assessment whose
 * publication they manage, BP-GRADE-APPROVE-001 first, then PUBLISH / CORRECT /
 * WITHDRAW). A caller admitted by a live publication-duty grant holds NO
 * user_roles row, so it has no role-derived scope and the mutate-parity check
 * above can never resolve one; its authority is the grant, whose schools the
 * guard published. The read is then bound to the assessment's parent class in
 * exactly those schools with the explicit tenant predicate (service_role
 * bypasses RLS). A label caller carries no grantedSchoolIds and keeps
 * assertAssessmentReadable's decision and scope untouched.
 *
 * Returns the where-clause the detail query must use, so the row it returns is
 * the row this admission checked.
 */
export async function assertAssessmentDetailReadable(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  caller: AssessmentReadCaller,
): Promise<Prisma.assessmentsWhereInput> {
  if (!caller.userId) throw new ForbiddenException('Missing caller identity');
  if (caller.grantedSchoolIds?.length) {
    const where: Prisma.assessmentsWhereInput = {
      id,
      tenant_id: tenantId,
      ...grantedSchoolsScopeWhere(tenantId, caller.grantedSchoolIds),
    };
    const assessment = await prisma.assessments.findFirst({
      where,
      select: { id: true },
    });
    if (!assessment) {
      throw new NotFoundException(`Assessment with ID ${id} not found`);
    }
    return where;
  }
  await assertAssessmentReadable(prisma, id, tenantId, caller);
  return { id, tenant_id: tenantId };
}

export async function findReadableAssessments(
  prisma: PrismaService,
  tenantId: string,
  filters: AssessmentReadFilters,
  caller: AssessmentReadCaller,
) {
  const limit = boundedLimit(filters.limit);
  const where = await readScope(prisma, tenantId, caller);
  if (filters.classId) where.class_section_id = filters.classId;
  if (filters.termId) where.term_id = filters.termId;
  if (filters.subjectId) where.subject_id = filters.subjectId;
  if (filters.status) where.status = filters.status;
  if (filters.type) where.type = filters.type;
  const legacyPage = async (after?: string) => {
    const cursor = decodeCreatedAtCursor(after);
    const [total, rows] = await requireAssessmentSoftDeleteSchema(() =>
      Promise.all([
        prisma.assessments.count({ where }),
        prisma.assessments.findMany({
          where,
          include: {
            classes: { select: { id: true, name: true } },
            courses: {
              select: { id: true, course_name: true, course_code: true },
            },
            subjects: { select: { id: true, name: true, code: true } },
            terms: { select: { name: true, is_current: true } },
            _count: { select: { grades: { where: { deleted_at: null } } } },
          },
          orderBy: [{ due_date: 'desc' }, { id: 'desc' }],
          ...createdAtCursorArgs(cursor),
          take: limit + 1,
        }),
      ]),
    );
    return toCursorPage(rows, limit, total);
  };
  // FR-021: the publication duties list definitions too.
  if (caller.grantedSchoolIds?.length) {
    return {
      success: true,
      pagination: 'LIVE_KEYSET' as const,
      ...(await withDefinitions(
        prisma,
        tenantId,
        caller.grantedSchoolIds,
        filters,
        limit,
        legacyPage,
      )),
      pagination: 'LIVE_KEYSET' as const,
    };
  }
  return {
    success: true,
    ...(await legacyPage(filters.after)),
    pagination: 'LIVE_KEYSET' as const,
  };
}

export async function findReadableGrades(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
  limitValue = 100,
  after?: string,
) {
  if (!caller) {
    return prisma.grades.findMany({
      where: {
        deleted_at: null,
        assessment_id: assessmentId,
        tenant_id: tenantId,
      },
      include: {
        students: {
          select: { admission_number: true, first_name: true, last_name: true },
        },
      },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }
  const limit = boundedLimit(limitValue);
  await assertAssessmentReadable(prisma, assessmentId, tenantId, caller);
  const where: Prisma.gradesWhereInput = {
    deleted_at: null,
    assessment_id: assessmentId,
    tenant_id: tenantId,
  };
  const cursor = decodeCreatedAtCursor(after);
  const [total, rows] = await Promise.all([
    prisma.grades.count({ where }),
    prisma.grades.findMany({
      where,
      include: {
        students: {
          select: { admission_number: true, first_name: true, last_name: true },
        },
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      ...createdAtCursorArgs(cursor),
      take: limit + 1,
    }),
  ]);
  return { success: true, ...toCursorPage(rows, limit, total) };
}

export async function getReadableStatistics(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  caller?: AssessmentReadCaller,
): Promise<AssessmentStatisticsResponseDto> {
  if (caller) {
    await assertAssessmentReadable(prisma, assessmentId, tenantId, caller);
  }
  const [agg] = await prisma.$queryRaw<
    {
      count: bigint;
      average: number | null;
      highest: number | null;
      lowest: number | null;
      passed: bigint;
      passing_marks: number | null;
      max_marks: number | null;
      organization_id: string | null;
    }[]
  >(Prisma.sql`
    WITH a AS (
      SELECT passing_marks, max_marks_exact, organization_id FROM assessments
      WHERE id = ${assessmentId}::uuid AND tenant_id = ${tenantId}::uuid
    )
    SELECT COUNT(*)::bigint AS count,
           AVG(marks_obtained) AS average,
           MAX(marks_obtained) AS highest,
           MIN(marks_obtained) AS lowest,
           (SELECT passing_marks::float8 FROM a) AS passing_marks,
           (SELECT max_marks_exact::float8 FROM a) AS max_marks,
           (SELECT organization_id FROM a) AS organization_id,
           -- assessments-11: the assessment's own passing_marks is the threshold; NULL never passes (not configured).
           COUNT(*) FILTER (WHERE max_marks_exact IS NOT NULL AND marks_obtained >= (SELECT passing_marks FROM a))::bigint AS passed
    FROM grades
    WHERE deleted_at IS NULL
      AND assessment_id = ${assessmentId}::uuid
      AND tenant_id = ${tenantId}::uuid
  `);
  const count = usageCounterNumber(agg?.count ?? 0);
  const threshold = await resolveAssessmentPassThreshold(prisma, tenantId, {
    passing_marks: agg?.passing_marks,
    max_marks: agg?.max_marks,
    organization_id: agg?.organization_id,
  });
  if (!threshold.configured) {
    return {
      count,
      average: Math.round(Number(agg?.average ?? 0) * 100) / 100,
      highest: Number(agg?.highest ?? 0),
      lowest: Number(agg?.lowest ?? 0),
      ...NOT_CONFIGURED_PASS_STATISTICS,
    };
  }
  const passThreshold = {
    passThreshold: threshold.marks,
    passThresholdConfigured: true,
  };
  if (count === 0) {
    return {
      count: 0,
      passed: 0,
      failed: 0,
      average: 0,
      failRate: 0,
      passRate: 0,
      highest: 0,
      lowest: 0,
      ...passThreshold,
    };
  }
  // The SQL above counts against the assessment's own passing_marks; when the
  // threshold came from the school pass mark, count against that instead.
  const passed =
    (agg?.passing_marks ?? null) === null
      ? await countPassedAtOrAbove(
          prisma,
          assessmentId,
          tenantId,
          threshold.marks,
        )
      : usageCounterNumber(agg?.passed ?? 0);
  const passRate = (passed / count) * 100;
  return {
    count,
    passed,
    failed: count - passed,
    average: Math.round(Number(agg?.average ?? 0) * 100) / 100,
    passRate: Math.round(passRate),
    failRate: 100 - Math.round(passRate),
    highest: Number(agg?.highest ?? 0),
    lowest: Number(agg?.lowest ?? 0),
    ...passThreshold,
  };
}

async function countPassedAtOrAbove(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  marks: number,
): Promise<number> {
  const [row] = await prisma.$queryRaw<{ passed: bigint }[]>(Prisma.sql`
    SELECT COUNT(*)::bigint AS passed
    FROM grades
    WHERE deleted_at IS NULL
      AND assessment_id = ${assessmentId}::uuid
      AND tenant_id = ${tenantId}::uuid
      AND marks_obtained >= ${marks}
  `);
  return usageCounterNumber(row?.passed ?? 0);
}
