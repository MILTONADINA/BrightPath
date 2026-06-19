import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { toDateOnly } from '../counseling/counseling.helpers';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

/**
 * Shared read shape for competency_assessments: keeps the competency_units
 * relation but clamps the students relation to STUDENT_IDENTITY_SELECT so the
 * full students row (national_id / date_of_birth / guardian_* / address) never
 * serializes to TEACHER/STUDENT/PARENT/HOD. Used by both the create/find paths
 * and this idempotency return so the short-circuit shape matches the create.
 */
export const COMPETENCY_ASSESSMENT_INCLUDE = {
  competency_units: true,
  students: { select: STUDENT_IDENTITY_SELECT },
} satisfies Prisma.competency_assessmentsInclude;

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
    include: COMPETENCY_ASSESSMENT_INCLUDE,
  });
}
