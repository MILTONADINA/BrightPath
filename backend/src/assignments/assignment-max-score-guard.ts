import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Guard against lowering an LMS assignment's max_score below an already-graded
 * submission. That would leave those submissions retroactively out-of-range
 * (assignment_submissions.score > max_score). Mirrors the assessment twin
 * (assertMaxMarksNotBelowGrades): refuse the lower bound if any existing
 * tenant-scoped submission's score exceeds the proposed new max.
 */
export async function assertMaxScoreNotBelowGradedSubmissions(
  prisma: PrismaService,
  assignmentId: string,
  tenantId: string,
  currentMaxScore: number | null,
  newMaxScore: number | null | undefined,
): Promise<void> {
  if (
    newMaxScore == null ||
    currentMaxScore == null ||
    newMaxScore >= currentMaxScore
  ) {
    return;
  }

  const overRange = await prisma.assignment_submissions.count({
    where: {
      assignment_id: assignmentId,
      tenant_id: tenantId,
      score: { gt: newMaxScore },
    },
  });

  if (overRange > 0) {
    throw new BadRequestException(
      'Cannot lower max score below existing graded submissions',
    );
  }
}
