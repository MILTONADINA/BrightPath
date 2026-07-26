import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertMaxMarksNotBelowGrades } from '../assessments/assessment-max-marks-guard';
import { assertAssessmentRefsInTenant } from '../assessments/assessment-tenant-guard';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';

/**
 * Pre-update domain guards for the grades/ assessment update twin — kept in
 * parity with the hardened assessments/ sibling (assertCallerCanMutate runs
 * first in the caller). Applied to the already-fetched row:
 *   1) RELEASED/VERIFIED edit-lock — a published/verified assessment is frozen.
 *   2) FK tenant-scope — re-pointed subject/class/term must stay in-tenant
 *      (R16-03: else the list join leaks a foreign tenant's names).
 *   3) MAX-MARKS FLOOR — refuse to lower max_marks below an existing grade.
 * NOTE: this twin's DTO field is `max_marks` (not the sibling's `total_marks`).
 */
export async function assertAssessmentUpdatable(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  current: { status?: string | null; max_marks?: number | null },
  data: GradesUpdateAssessmentDto,
): Promise<void> {
  if (current.status === 'released' || current.status === 'verified') {
    throw new BadRequestException(
      'Cannot update a released or verified assessment',
    );
  }

  await assertAssessmentRefsInTenant(prisma, tenantId, {
    subject_id: data.subject_id,
    class_section_id: data.class_section_id,
    term_id: data.term_id,
  });

  await assertMaxMarksNotBelowGrades(
    prisma,
    assessmentId,
    tenantId,
    current.max_marks ?? null,
    data.max_marks,
  );
}
