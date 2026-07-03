import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';

/**
 * Grade-completion counts for a (class-section, subject): how many currently
 * enrolled students exist and how many have a grade for the subject. The
 * enrolled total matches BOTH 'active' (legacy prod) and 'enrolled' via
 * ENROLLED_STATUSES so it doesn't undercount. Caller must already be
 * ownership-checked (assertCanImport) — this helper does no authorization.
 */
export async function computeGradeStatus(
  prisma: PrismaService,
  classId: string,
  subjectId: string,
  tenantId: string,
): Promise<{ graded: number; total: number }> {
  const total = await prisma.student_enrollments.count({
    where: {
      deleted_at: null,
      class_section_id: classId,
      tenant_id: tenantId,
      status: { in: ENROLLED_STATUSES },
    },
  });
  const graded = await prisma.grades.count({
    where: {
      deleted_at: null,
      class_section_id: classId,
      subject_id: subjectId,
      tenant_id: tenantId,
    },
  });
  return { graded, total };
}
