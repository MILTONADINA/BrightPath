import { PrismaService } from '../../prisma/prisma.service';

/**
 * R92 idempotency for reading assessments. recordReadingAssessment had no dedup,
 * so a double-submit / offline replay stacked duplicate reading_levels rows for
 * the same (tenant, student, assessment_date) — skewing getReadingLevels and the
 * "latest level" reads. Returns any existing row for that natural key so the
 * caller short-circuits the create on a replay.
 */
export async function findExistingReadingAssessment(
  prisma: PrismaService,
  tenantId: string,
  studentId: string,
  assessmentDate: Date,
) {
  return prisma.reading_levels.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      assessment_date: assessmentDate,
    },
  });
}
