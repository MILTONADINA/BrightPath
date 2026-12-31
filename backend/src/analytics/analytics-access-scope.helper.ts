import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { assertSafeIdentifier } from '../common/safe-sql-identifier.helper';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { normalizeRole } from '../auth/app-roles';
import { RoleScopedRequest } from '../auth/roles.guard';
import {
  type ActorOrganizationScope,
  type ActorRoleRow,
  assertScopeCoversOrganization,
  rolesEffectiveInOrganization,
  scopeFromRoleRows,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { liveAssignmentOnly } from '../teacher/teaching-assignee.helper';

export interface AnalyticsAccessContext {
  /** Immutable tenant snapshot set by SupabaseStrategy/RolesGuard. */
  tenantId: string;
  userId: string;
  /** Only rows whose own role authorized the current route. */
  authorizedRoleRows: ActorRoleRow[];
  organizationScope: ActorOrganizationScope;
}

/** Build a fail-closed service context from RolesGuard output. */
export function analyticsAccessContext(
  req: RoleScopedRequest | undefined,
): AnalyticsAccessContext {
  const tenantId = requireTenantId(req?.user?.tenant_id);
  const userId = requireActorId(req?.user?.sub);
  const rows = req?.authorizedRoleRows ?? [];
  if (rows.length === 0) {
    throw new ForbiddenException('Analytics authorization scope is required');
  }
  return {
    tenantId,
    userId,
    authorizedRoleRows: rows,
    organizationScope: scopeFromRoleRows(rows),
  };
}

/** Direct Prisma predicate for a model carrying organization_id. */
export function analyticsOrganizationWhere(
  scope: ActorOrganizationScope,
  includeTenantGlobalRows = false,
): Record<string, unknown> {
  if (scope.tenantWide) return {};
  if (includeTenantGlobalRows) {
    return {
      OR: [
        { organization_id: { in: scope.organizationIds } },
        { organization_id: null },
      ],
    };
  }
  return { organization_id: { in: scope.organizationIds } };
}

/** Closed set of `alias.organization_id` columns the analytics queries scope by. */
const ANALYTICS_ORGANIZATION_COLUMNS = [
  's.organization_id',
  'st.organization_id',
  'c.organization_id',
  'students.organization_id',
] as const;

/** SQL suffix for an already-tenant-pinned query. `column` is internal only. */
export function analyticsOrganizationSql(
  scope: ActorOrganizationScope,
  column: string,
  includeTenantGlobalRows = false,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  if (!/^[a-z_][a-z0-9_]*\.[a-z_][a-z0-9_]*$/i.test(column)) {
    throw new Error('Unsafe analytics organization column');
  }
  if (scope.organizationIds.length === 0) return Prisma.sql`AND FALSE`;
  const ids = Prisma.join(
    scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`),
  );
  const field = Prisma.raw(
    assertSafeIdentifier(column, 'analytics organization column', {
      allowed: ANALYTICS_ORGANIZATION_COLUMNS,
    }),
  );
  return includeTenantGlobalRows
    ? Prisma.sql`AND (${field} IN (${ids}) OR ${field} IS NULL)`
    : Prisma.sql`AND ${field} IN (${ids})`;
}

const TEACHING_ROLES = new Set(['teacher', 'class_teacher']);

function effectiveRoles(
  context: AnalyticsAccessContext,
  organizationId: string | null,
): string[] {
  return rolesEffectiveInOrganization(
    context.authorizedRoleRows,
    organizationId,
  )
    .map((role) => normalizeRole(role))
    .filter((role): role is NonNullable<typeof role> => role !== null);
}

async function assertTeacherOwnsOneSection(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  sectionIds: string[],
): Promise<void> {
  if (sectionIds.length === 0) {
    throw new ForbiddenException('You can only view students you teach');
  }
  const staff = await prisma.staff.findFirst({
    where: {
      tenant_id: context.tenantId,
      deleted_at: null,
      OR: [{ user_id: context.userId }, { profile_id: context.userId }],
    },
    select: { id: true },
  });
  const [homeroom, timetable, subject] = await Promise.all([
    staff
      ? prisma.class_sections.findFirst({
          where: {
            tenant_id: context.tenantId,
            id: { in: sectionIds },
            OR: [
              { class_teacher_id: staff.id },
              { classes: { class_teacher_id: staff.id } },
            ],
          },
          select: { id: true },
        })
      : null,
    staff
      ? prisma.timetable_entries.findFirst({
          where: {
            tenant_id: context.tenantId,
            teacher_id: staff.id,
            class_section_id: { in: sectionIds },
          },
          select: { id: true },
        })
      : null,
    prisma.class_subjects.findFirst({
      where: {
        tenant_id: context.tenantId,
        teacher_id: context.userId,
        ...(await liveAssignmentOnly(prisma, context.tenantId, context.userId)),
        class_section_id: { in: sectionIds },
      },
      select: { id: true },
    }),
  ]);
  if (!homeroom && !timetable && !subject) {
    throw new ForbiddenException('You can only view students you teach');
  }
}

/**
 * Bind a student UUID to both the authorizing school row and, for a plain
 * teacher, a current class relationship. Returns the trusted student shape so
 * callers do not need a second tenant-only lookup.
 */
export async function assertAnalyticsStudentAccess(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  studentId: string,
) {
  const student = await prisma.students.findFirst({
    where: {
      id: studentId,
      tenant_id: context.tenantId,
      deleted_at: null,
    },
    select: {
      id: true,
      organization_id: true,
      first_name: true,
      last_name: true,
    },
  });
  if (!student) throw new NotFoundException('Student not found');
  assertScopeCoversOrganization(
    context.organizationScope,
    student.organization_id,
    'that student school',
  );

  const roles = effectiveRoles(context, student.organization_id);
  if (roles.some((role) => !TEACHING_ROLES.has(role))) return student;
  if (!roles.some((role) => TEACHING_ROLES.has(role))) {
    throw new ForbiddenException('No role authorizes this student');
  }

  const enrollments = await prisma.student_enrollments.findMany({
    // One learner can have multiple concurrent programme rows, but the set is
    // intrinsically bounded by that learner. Every candidate class must be
    // considered or a valid co-teacher relationship can be omitted.
    where: {
      tenant_id: context.tenantId,
      student_id: student.id,
      status: { in: ENROLLED_STATUSES },
      deleted_at: null,
    },
    select: { class_section_id: true },
    take: 100,
  });
  await assertTeacherOwnsOneSection(prisma, context, [
    ...new Set(enrollments.map((row) => row.class_section_id)),
  ]);
  return student;
}

/** Bind a chart/class UUID to the school and a plain teacher assignment. */
export async function assertAnalyticsClassSectionAccess(
  prisma: PrismaService,
  context: AnalyticsAccessContext,
  classSectionId: string,
): Promise<void> {
  const section = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: context.tenantId },
    select: {
      id: true,
      classes: { select: { organization_id: true } },
      programs: { select: { organization_id: true } },
    },
  });
  if (!section) throw new NotFoundException('Class section not found');
  const organizationId =
    section.classes?.organization_id ??
    section.programs?.organization_id ??
    null;
  assertScopeCoversOrganization(
    context.organizationScope,
    organizationId,
    'that class school',
  );
  const roles = effectiveRoles(context, organizationId);
  if (roles.some((role) => !TEACHING_ROLES.has(role))) return;
  await assertTeacherOwnsOneSection(prisma, context, [section.id]);
}
