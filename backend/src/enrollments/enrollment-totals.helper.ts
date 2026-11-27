import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { studentReadRelation } from '../common/student-relation-scope.helper';

/**
 * INV-TENANCY-013: enrolment totals. `readScope` (`studentListScopeWhere`) is
 * part of every count, so a teacher's totals cover only the students they teach.
 */
export async function enrollmentTotals(
  prisma: Pick<PrismaService, 'student_enrollments'>,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  academicYearId?: string,
) {
  const where: Prisma.student_enrollmentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    ...studentReadRelation(tenantId, readScope),
  };
  if (academicYearId) where.academic_year_id = academicYearId;
  const whereEnrolled = { ...where, status: { in: ENROLLED_STATUSES } };
  const whereWithdrawn = { ...where, status: 'withdrawn' };
  const [total, active, withdrawn] = await Promise.all([
    prisma.student_enrollments.count({ where }),
    prisma.student_enrollments.count({ where: whereEnrolled }),
    prisma.student_enrollments.count({ where: whereWithdrawn }),
  ]);
  return { total, active, withdrawn };
}
