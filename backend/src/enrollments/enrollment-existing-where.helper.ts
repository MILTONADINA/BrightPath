import type { Prisma } from '@prisma/client';
import { enrollmentStatusWhere } from '../students/enrollment-status';
import { studentReadRelation } from '../common/student-relation-scope.helper';

/**
 * Natural-key predicate for "does this student already hold an enrollment in
 * this section and year". Tenant-only for the write paths (transfer / create
 * race recovery); the read route `GET /enrollments/check` passes the caller's
 * `studentListScopeWhere` (school scope, and for a teacher the teaching
 * relationship) so both are part of the same query (INV-TENANCY-013) - a
 * sibling-school or untaught student's row matches nothing.
 */
export function existingEnrollmentWhere(
  tenantId: string,
  studentId: string,
  classSectionId: string,
  academicYearId: string,
  status: string | string[],
  // Required on purpose: `null` is the explicit, greppable tenant-only choice
  // for write paths; omitting the school predicate can no longer happen by
  // forgetting an optional argument.
  readScope: Prisma.studentsWhereInput | null,
): Prisma.student_enrollmentsWhereInput {
  return {
    deleted_at: null,
    student_id: studentId,
    class_section_id: classSectionId,
    academic_year_id: academicYearId,
    status: Array.isArray(status)
      ? { in: status }
      : enrollmentStatusWhere(status),
    tenant_id: tenantId,
    ...(readScope ? studentReadRelation(tenantId, readScope) : {}),
  };
}
