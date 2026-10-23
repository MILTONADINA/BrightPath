import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { studentReadRelation } from '../common/student-relation-scope.helper';

/**
 * INV-TENANCY-013: per-section enrolment figures. Every count carries the
 * caller's school through the student relation (`readScope` has no default),
 * and the section's own lookup carries the tenant.
 */
export async function classEnrollmentStats(
  prisma: PrismaService,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  classSectionId: string,
) {
  const base = {
    deleted_at: null,
    class_section_id: classSectionId,
    tenant_id: tenantId,
    ...studentReadRelation(tenantId, readScope),
  };
  const countWhere = (
    status?: Prisma.student_enrollmentsWhereInput['status'],
  ) => prisma.student_enrollments.count({ where: { ...base, status } });
  const [total, active, pending, withdrawn] = await Promise.all([
    prisma.student_enrollments.count({ where: base }),
    countWhere({ in: ENROLLED_STATUSES }),
    countWhere('pending'),
    countWhere('withdrawn'),
  ]);
  const classSection = await prisma.class_sections.findFirst({
    where: { id: classSectionId, tenant_id: tenantId },
    select: { capacity: true },
  });
  return {
    total,
    active,
    pending,
    withdrawn,
    capacity: classSection?.capacity,
  };
}

export function activeEnrollmentCount(
  prisma: PrismaService,
  tenantId: string,
  readScope: Prisma.studentsWhereInput,
  classSectionId: string,
) {
  return prisma.student_enrollments.count({
    where: {
      deleted_at: null,
      class_section_id: classSectionId,
      status: { in: ENROLLED_STATUSES },
      tenant_id: tenantId,
      ...studentReadRelation(tenantId, readScope),
    },
  });
}
