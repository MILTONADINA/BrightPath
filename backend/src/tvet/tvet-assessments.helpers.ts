import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toDateOnly } from '../counseling/counseling.helpers';

/**
 * R78-style idempotency for createCompetencyAssessment: competency_assessments
 * has no @@unique, so a double-submit of a graded result inflates the attempt
 * count / progress percentage. Returns a matching row on the natural key, or
 * null. Normalises the @db.Date (mirroring the create's coercion) and the
 * defaulted attempt_number so the key matches what the create persists. The
 * same include as the create is requested so the short-circuit return shape
 * matches the create's response.
 */
export function findDuplicateCompetencyAssessment(
  prisma: PrismaService,
  data: Prisma.competency_assessmentsUncheckedCreateInput,
) {
  const assessmentDate =
    typeof data.assessment_date === 'string'
      ? toDateOnly(data.assessment_date)
      : (data.assessment_date ?? null);
  return prisma.competency_assessments.findFirst({
    where: {
      tenant_id: data.tenant_id,
      student_id: data.student_id,
      unit_id: data.unit_id,
      enrollment_id: data.enrollment_id,
      assessment_date: assessmentDate,
      attempt_number: data.attempt_number ?? 1,
    },
    include: { competency_units: true, students: true },
  });
}
