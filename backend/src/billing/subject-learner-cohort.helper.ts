import { UnprocessableEntityException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  loadDesignations,
  type LearnerCohort,
} from './subject-designation-read.helper';

/**
 * STRUCT-SUBJ-009: the grade level of the current class placement and the
 * current programme. When the school has published a cohort record and the
 * learner has neither, nothing is enrolled.
 */
export async function learnerCohort(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  studentId: string,
): Promise<LearnerCohort> {
  const placement = await prisma.student_enrollments.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      status: 'enrolled',
      deleted_at: null,
    },
    orderBy: [{ enrollment_date: 'desc' }, { id: 'desc' }],
    select: { grade_level_id: true },
  });
  const programme = await prisma.student_program_enrollments.findFirst({
    where: { tenant_id: tenantId, student_id: studentId, status: 'active' },
    orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    select: { program_id: true },
  });
  const cohort = {
    gradeLevelId: placement?.grade_level_id ?? null,
    programId: programme?.program_id ?? null,
  };
  if (cohort.gradeLevelId || cohort.programId) return cohort;
  const { cohortRecords } = await loadDesignations(
    prisma,
    tenantId,
    organizationId,
    cohort,
  );
  if (cohortRecords)
    throw new UnprocessableEntityException({
      code: 'LEARNER_COHORT_UNKNOWN',
      message: 'Place the learner in a class or programme first',
    });
  return cohort;
}
