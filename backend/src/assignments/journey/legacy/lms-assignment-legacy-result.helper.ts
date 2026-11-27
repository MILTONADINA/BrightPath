import { PrismaService } from '../../../prisma/prisma.service';
import { DomainException } from '../../../common/errors/domain.exception';
import { ErrorCode } from '../../../common/errors/error-codes';
import {
  type JourneyAssignmentScope,
  journeyNotFound,
  resolveJourneyAssignment,
} from '../../lms-assignment-journey.helper';
import type { LmsAssignmentResultService } from '../lms-assignment-result.service';
import type {
  LmsAssignmentJourneyLegacyGradeDto,
  LmsAssignmentJourneyLegacyReturnDto,
} from './lms-assignment-legacy.dto';
import { dualWriteLegacyResult } from './lms-assignment-legacy-dual-write.helper';
import { assertLegacyGradePath } from '../../assignment-model-path-fence.guard';

/**
 * Feature 64 FR-009: the legacy grade and return routes no longer overwrite
 * assignment_submissions in place. Each creates a new, superseding result version through the
 * one LmsAssignmentResultService (exact decimal bounded by the version maximum, capability +
 * current staff assignment, review rule for RETURN), then dual-writes the legacy score and
 * feedback columns for read compatibility.
 */

type ResultRecorder = Pick<LmsAssignmentResultService, 'record'>;

interface LegacySubmissionAttempt {
  submission: { id: string; assignment_id: string; student_id: string };
  scope: JourneyAssignmentScope;
  attemptId: string;
}

/**
 * Maps a legacy submission id onto its latest submitted feature 65 attempt (DC-1) inside
 * tenant + school leaf.
 * A submission in another tenant/leaf, or one with no attempt (never submitted, not yet
 * backfilled), answers the same 404 so existence is never confirmed (FR-008).
 */
export async function resolveLegacySubmissionAttempt(
  prisma: PrismaService,
  tenantId: string,
  submissionId: string,
): Promise<LegacySubmissionAttempt> {
  const submission = await prisma.assignment_submissions.findFirst({
    where: { id: submissionId, tenant_id: tenantId },
    select: {
      id: true,
      assignment_id: true,
      student_id: true,
      lms_assignments: { select: { anchor_kind: true } },
    },
  });
  if (!submission) throw journeyNotFound();
  // Feature 65 FR-005/FR-007: a model assignment never takes a result through a submission row.
  assertLegacyGradePath(submission.lms_assignments ?? {});
  const scope = await resolveJourneyAssignment(
    prisma,
    tenantId,
    submission.assignment_id,
  );
  const attempt = await prisma.lms_assignment_attempts.findFirst({
    where: {
      tenant_id: tenantId,
      organization_id: scope.organizationId,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
      state: 'submitted',
    },
    orderBy: { attempt_no: 'desc' },
    select: { id: true },
  });
  if (!attempt) throw journeyNotFound();
  return {
    submission: {
      id: submission.id,
      assignment_id: submission.assignment_id,
      student_id: submission.student_id,
    },
    scope,
    attemptId: attempt.id,
  };
}

export interface LegacyResultOutcome {
  replayed: boolean;
  body: {
    resultId: string;
    resultVersion: number;
    state: string;
    submissionId: string;
  };
}

async function recordAndProject(
  prisma: PrismaService,
  results: ResultRecorder,
  target: LegacySubmissionAttempt,
  actorId: string,
  request: Parameters<ResultRecorder['record']>[3],
  letterGrade?: string,
): Promise<LegacyResultOutcome> {
  const outcome = await results.record(
    target.scope.tenantId,
    actorId,
    target.attemptId,
    request,
  );
  await dualWriteLegacyResult(prisma, {
    scope: target.scope,
    submission: target.submission,
    attemptId: target.attemptId,
    resultVersion: outcome.body.resultVersion,
    state: outcome.body.state,
    actorId,
    letterGrade,
  });
  return {
    replayed: outcome.replayed,
    body: { ...outcome.body, submissionId: target.submission.id },
  };
}

/** POST /assignments/submissions/:id/grade: SAVE (draft) or RETURN, as a new version. */
export async function recordLegacyGrade(
  prisma: PrismaService,
  results: ResultRecorder,
  input: {
    tenantId: string;
    actorId: string;
    submissionId: string;
    dto: LmsAssignmentJourneyLegacyGradeDto;
  },
): Promise<LegacyResultOutcome> {
  const target = await resolveLegacySubmissionAttempt(
    prisma,
    input.tenantId,
    input.submissionId,
  );
  const { dto } = input;
  return recordAndProject(
    prisma,
    results,
    target,
    input.actorId,
    {
      intent_id: dto.intent_id,
      score: dto.score.toFixed(2),
      ...(dto.feedback !== undefined ? { feedback: dto.feedback } : {}),
      action: dto.return_to_student ? 'RETURN' : 'SAVE',
      baseResultVersion: dto.base_result_version,
    },
    dto.grade,
  );
}

/**
 * PATCH /assignments/submissions/:id/return: a RETURN version that carries the latest score
 * forward (and the new feedback when given). A missing base version answers STALE_BASE_RESULT.
 */
export async function recordLegacyReturn(
  prisma: PrismaService,
  results: ResultRecorder,
  input: {
    tenantId: string;
    actorId: string;
    submissionId: string;
    dto: LmsAssignmentJourneyLegacyReturnDto;
  },
): Promise<LegacyResultOutcome> {
  const target = await resolveLegacySubmissionAttempt(
    prisma,
    input.tenantId,
    input.submissionId,
  );
  // The version being returned is read by its number, so a replay of the same intent after
  // commit still carries the same score; the result service enforces "base is the latest".
  const base = await prisma.assignment_results.findFirst({
    where: {
      tenant_id: input.tenantId,
      organization_id: target.scope.organizationId,
      attempt_id: target.attemptId,
      result_version: input.dto.base_result_version,
    },
    select: { score: true, feedback: true },
  });
  if (!base) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_STALE_BASE_RESULT,
      'There is no such result version to return; reload before returning.',
    );
  }
  const feedback = input.dto.feedback ?? base.feedback ?? undefined;
  return recordAndProject(prisma, results, target, input.actorId, {
    intent_id: input.dto.intent_id,
    score: base.score.toFixed(2),
    ...(feedback !== undefined ? { feedback } : {}),
    action: 'RETURN',
    baseResultVersion: input.dto.base_result_version,
  });
}
