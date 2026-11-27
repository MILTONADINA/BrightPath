import { PrismaService } from '../../prisma/prisma.service';

/**
 * TRUTH-038 fallback for a single report card. Enrollment writers leave
 * `term_id` NULL, so the term-keyed read finds nothing. The governing record is
 * then the student's newest live enrollment whose academic year contains the
 * requested term. Only consulted when the term-keyed read returned no row.
 */
export function loadTermYearEnrollment(
  prisma: PrismaService,
  studentId: string,
  termId: string,
  tenantId: string,
) {
  return prisma.student_enrollments.findFirst({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      deleted_at: null,
      term_id: null,
      academic_years: { terms: { some: { id: termId, tenant_id: tenantId } } },
    },
    include: { class_sections: true },
    orderBy: { created_at: 'desc' },
  });
}
