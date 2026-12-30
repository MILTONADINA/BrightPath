import { PrismaService } from '../../../prisma/prisma.service';
import type { JourneyAssignmentScope } from '../../lms-assignment-journey.helper';

/**
 * Feature 64 Rollout step (2) "dual-write ... results alongside the old assignment_submissions
 * columns". The journey result rows are authoritative; the legacy score columns are a
 * read-compatibility projection written after the journey commit so old readers keep working
 * until read cutover (step 4). Attempts themselves are feature 65's (DC-1); the legacy submit
 * projection is gone with the legacy submit path.
 *
 * assignment_submissions has no organization_id column, so the school leaf is enforced by
 * reading the journey row with tenant + organization + attempt predicates first and then
 * writing the legacy row with tenant + assignment + student predicates (FR-013). Only a
 * legacy-anchored assignment reaches here (assertLegacyGradePath, feature 65 FR-005/FR-007).
 */

export interface LegacyResultDualWrite {
  scope: Pick<JourneyAssignmentScope, 'tenantId' | 'organizationId'>;
  submission: { id: string; assignment_id: string; student_id: string };
  attemptId: string;
  resultVersion: number;
  state: string;
  actorId: string;
  letterGrade?: string;
}

/**
 * Projects the latest result version onto the legacy score/feedback columns. A replay of an
 * older intent (a version that has since been superseded) never rewrites them, so the legacy
 * columns always mirror the newest version and earlier versions stay in assignment_results.
 */
export async function dualWriteLegacyResult(
  prisma: PrismaService,
  input: LegacyResultDualWrite,
): Promise<void> {
  const { scope, submission } = input;
  const latest = await prisma.assignment_results.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      attempt_id: input.attemptId,
    },
    orderBy: { result_version: 'desc' },
    select: {
      result_version: true,
      score: true,
      feedback: true,
      created_at: true,
    },
  });
  if (!latest || latest.result_version !== input.resultVersion) return;
  await prisma.assignment_submissions.updateMany({
    where: {
      id: submission.id,
      tenant_id: scope.tenantId,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
    },
    data: {
      score: latest.score,
      feedback: latest.feedback,
      status: input.state === 'RETURNED' ? 'returned' : 'graded',
      graded_by: input.actorId,
      graded_at: latest.created_at,
      updated_at: new Date(),
      ...(input.letterGrade !== undefined
        ? { letter_grade: input.letterGrade }
        : {}),
    },
  });
}
