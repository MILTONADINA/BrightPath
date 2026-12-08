import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * SEC-009: school scope of the exams module.
 *
 * `exam_sessions.organization_id` is REQUIRED, so a session belongs to exactly
 * one school. Every other exam table reaches its school through a relation:
 * entries through `exam_sessions`, seating and invigilators through the entry,
 * seating also through the learner's `students.organization_id`, invigilators
 * through `staff.organization_id`. Backend Prisma bypasses RLS, so every query
 * must carry these predicates itself. A record of another school is answered
 * with the same 404 as an unknown id.
 */
export const EXAM_SESSION_NOT_FOUND = 'Exam session not found';
export const EXAM_ENTRY_NOT_FOUND = 'Exam timetable entry not found';
export const EXAM_STAFF_NOT_FOUND = 'Staff member not found';

/** `exam_sessions` rows of the caller's schools. */
export function examSessionScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.exam_sessionsWhereInput {
  return requiredOrganizationRecordScopeWhere(scope);
}

/** `exam_timetable_entries` whose session is in the caller's schools. */
export function examEntryScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.exam_timetable_entriesWhereInput {
  return { exam_sessions: examSessionScopeWhere(scope) };
}

/** `students` / `staff` rows (required school column) of the caller's schools. */
export function examPersonScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.studentsWhereInput & Prisma.staffWhereInput {
  return requiredOrganizationRecordScopeWhere(scope);
}

/**
 * `classes` rows of the caller's schools (`classes.organization_id` is
 * required). A class section reaches its school through `classes`.
 */
export function examClassScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.classesWhereInput {
  return requiredOrganizationRecordScopeWhere(scope);
}

/**
 * `assessments` of the caller's schools. An assessment inherits its school
 * from the parent `classes` row (as the assessments module does); one with no
 * class is not visible to a school-scoped caller.
 */
export function examAssessmentScopeWhere(
  scope: ActorOrganizationScope,
): Prisma.assessmentsWhereInput {
  if (scope.tenantWide) return {};
  return {
    classes: { is: { organization_id: { in: scope.organizationIds } } },
  };
}

/** Raw-SQL twin of {@link examAssessmentScopeWhere} for alias `a` = assessments. */
export function examAssessmentScopeSql(
  scope: ActorOrganizationScope,
): Prisma.Sql {
  if (scope.tenantWide) return Prisma.sql`TRUE`;
  return Prisma.sql`EXISTS (
    SELECT 1 FROM classes sc
    WHERE sc.id = a.class_section_id
      AND sc.tenant_id = a.tenant_id
      AND sc.organization_id = ANY(${scope.organizationIds}::uuid[])
  )`;
}

/** Independently scope a joined learner to its row's tenant and caller's schools. */
export function examLearnerScopeSql(
  scope: ActorOrganizationScope,
  studentId: Prisma.Sql,
  tenantId: Prisma.Sql,
): Prisma.Sql {
  return Prisma.sql`EXISTS (
    SELECT 1 FROM students ep
    WHERE ep.id = ${studentId} AND ep.tenant_id = ${tenantId}
      AND ${scope.tenantWide ? Prisma.sql`TRUE` : Prisma.sql`ep.organization_id = ANY(${scope.organizationIds}::uuid[])`}
  )`;
}

/** Load a session of the caller's tenant AND schools, or 404. */
export async function requireScopedExamSession(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const session = await prisma.exam_sessions.findFirst({
    where: { id, tenant_id: tenantId, ...examSessionScopeWhere(scope) },
  });
  if (!session) throw new NotFoundException(EXAM_SESSION_NOT_FOUND);
  return session;
}

/** Load a timetable entry of the caller's tenant AND schools, or 404. */
export async function requireScopedExamEntry(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const entry = await prisma.exam_timetable_entries.findFirst({
    where: { id, tenant_id: tenantId, ...examEntryScopeWhere(scope) },
  });
  if (!entry) throw new NotFoundException(EXAM_ENTRY_NOT_FOUND);
  return entry;
}

/** Load a staff member of the caller's tenant AND schools, or 404. */
export async function requireScopedExamStaff(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const staff = await prisma.staff.findFirst({
    where: {
      id,
      tenant_id: tenantId,
      deleted_at: null,
      ...examPersonScopeWhere(scope),
    },
    select: { id: true },
  });
  if (!staff) throw new NotFoundException(EXAM_STAFF_NOT_FOUND);
  return staff;
}
