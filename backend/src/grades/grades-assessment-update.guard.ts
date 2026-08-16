import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { authorizeAssessmentUpdate } from '../assessments/assessment-tenant-guard';
import type { AssessmentCaller } from '../assessments/assessment-ownership';
import { GradesUpdateAssessmentDto } from './dto/update-assessment.dto';

/**
 * Pre-update domain guards for the grades/ assessment update twin — kept in
 * parity with the hardened assessments/ sibling (assertCallerCanMutate runs
 * first in the caller). Applied to the already-fetched row:
 *   1) RELEASED/VERIFIED edit-lock — a published/verified assessment is frozen.
 *   2) FK tenant-scope — re-pointed subject/class/term must stay in-tenant
 *      (R16-03: else the list join leaks a foreign tenant's names).
 * The max-marks floor runs with the final write under a parent-row lock in
 * updateAssessmentWithGradeFloor; doing it here would recreate the TOCTOU.
 * NOTE: this twin's DTO field is `max_marks` (not the sibling's `total_marks`).
 */
export async function assertAssessmentUpdatable(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  current: {
    status?: string | null;
    max_marks?: number | null;
    class_section_id: string | null;
    subject_id: string | null;
  },
  data: GradesUpdateAssessmentDto,
  caller?: AssessmentCaller,
): Promise<{ classSectionId: string | null | undefined }> {
  if (current.status === 'released' || current.status === 'verified') {
    throw new BadRequestException(
      'Cannot update a released or verified assessment',
    );
  }

  return authorizeAssessmentUpdate(
    prisma,
    tenantId,
    current,
    {
      subject_id: data.subject_id,
      class_section_id: data.class_section_id,
      term_id: data.term_id,
    },
    caller,
  );
}
