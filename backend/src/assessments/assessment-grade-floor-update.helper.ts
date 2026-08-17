import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaxMarksNotBelowGrades } from './assessment-max-marks-guard';
import {
  updateUnreleasedAssessment,
  type AuthorizedAssessmentScope,
} from './assessment-edit-cas';

/**
 * Lower an assessment cap while holding the parent row lock through the grade
 * floor decision and the final CAS update. Grade writes take the conflicting
 * FOR SHARE lock in the database trigger, so one writer must observe the other.
 */
export async function updateAssessmentWithGradeFloor(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  currentMaxMarks: number | null,
  newMaxMarks: number | null | undefined,
  data: Prisma.assessmentsUncheckedUpdateManyInput,
  authorizedScope?: AuthorizedAssessmentScope,
) {
  if (
    newMaxMarks == null ||
    currentMaxMarks == null ||
    newMaxMarks >= currentMaxMarks
  ) {
    return updateUnreleasedAssessment(
      prisma,
      id,
      tenantId,
      data,
      authorizedScope,
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw<{ max_marks: number }[]>(Prisma.sql`
      SELECT max_marks
      FROM public.assessments
      WHERE id = ${id}::uuid
        AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);

    await assertMaxMarksNotBelowGrades(tx, id, tenantId, newMaxMarks);
    return updateUnreleasedAssessment(tx, id, tenantId, data, authorizedScope);
  });
}
