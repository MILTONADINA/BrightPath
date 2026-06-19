import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Guard against lowering an assessment's max_marks below an already-recorded
 * grade. That would leave those grades retroactively out-of-range
 * (marks_obtained > max_marks). Refuse the lower bound if any existing
 * (non-tombstoned) grade exceeds the proposed new max.
 */
export async function assertMaxMarksNotBelowGrades(
  prisma: PrismaService,
  assessmentId: string,
  tenantId: string,
  currentMaxMarks: number | null,
  newMaxMarks: number | null | undefined,
): Promise<void> {
  if (
    newMaxMarks == null ||
    currentMaxMarks == null ||
    newMaxMarks >= currentMaxMarks
  ) {
    return;
  }

  const overRange = await prisma.grades.count({
    where: {
      deleted_at: null,
      assessment_id: assessmentId,
      tenant_id: tenantId,
      marks_obtained: { gt: newMaxMarks },
    },
  });

  if (overRange > 0) {
    throw new BadRequestException(
      'Cannot lower max marks below existing recorded grades',
    );
  }
}
