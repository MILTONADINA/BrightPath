import { Logger } from '@nestjs/common';
import type { lms_quiz_attempts } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ATTEMPT_STATUSES,
  attemptTransitionAllowed,
  type AttemptStatus,
} from '../common/graph-lms-quiz-model-policy-helper';
import { writeQuizAudit, type QuizTx } from './lms-quiz-model.helper';
import type { LearnerScope } from './lms-quiz-attempt.helper';
import { monotonicMs } from './lms-quiz-attempt-write.helper';
import { LMS_OPERATION } from '../lms/lms-provenance-operations';

/**
 * BPB-LMS-QUIZ-MODEL FR-007 / US-71.5 attempt lifecycle primitive.
 *
 * One transition primitive for every lifecycle move after allocation and first
 * save. It runs inside the caller's transaction and:
 *  - checks the move against the D2 transition table (attemptTransitionAllowed);
 *  - compare-and-sets the attempt on row_version with explicit tenant_id,
 *    organization_id and student_id predicates (Prisma bypasses RLS);
 *  - appends a versioned lms_attempt_transitions row (version_no = row_version + 1);
 *  - writes the lms_attempt_receipts row exactly once, when the attempt first
 *    reaches a terminal status, with exact learner, quiz version, start,
 *    deadline and monotonic provenance;
 *  - writes an in-transaction audit event.
 *
 * It never reads or writes lms_answer_entries (answers stay recoverable after
 * any terminal or conflicted transition) and its input carries no grading or
 * result field: grading and result publication are never lifecycle actors, so
 * only the closed set of lifecycle sources below is accepted.
 */
const logger = new Logger('LmsQuizAttemptLifecycle');

export const ATTEMPT_TRANSITION_SOURCES = [
  'server.deadline',
  'server.submission',
  'server.conflict',
  'server.abandon',
  'server.invalidation',
] as const;
export type AttemptTransitionSource =
  (typeof ATTEMPT_TRANSITION_SOURCES)[number];

/** Statuses after which the attempt accepts no further learner work. */
export const TERMINAL_ATTEMPT_STATUSES: readonly AttemptStatus[] = [
  'SUBMITTED',
  'AUTO_SUBMITTED',
  'EXPIRED',
  'ABANDONED',
  'INVALIDATED',
];

export function isTerminalAttemptStatus(status: string): boolean {
  return (TERMINAL_ATTEMPT_STATUSES as readonly string[]).includes(status);
}

export interface AttemptTransitionRequest {
  to: AttemptStatus;
  source: AttemptTransitionSource;
  /** The authenticated principal on whose request the server moves the attempt. */
  actorId: string;
  /** Server instant of the move; never a client clock. */
  now: Date;
}

function isAttemptStatus(value: string): value is AttemptStatus {
  return (ATTEMPT_STATUSES as readonly string[]).includes(value);
}

function refuse(reason: string, attempt: lms_quiz_attempts): never {
  throw new DomainException(
    ErrorCode.ATTEMPT_NOT_ACTIVE,
    'Attempt cannot make this transition',
    {
      reason,
      status: attempt.status,
    },
  );
}

/** Local wall-clock rendering of an instant in the policy's timezone. */
export function localInstantValue(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const get = (type: string) =>
    parts.find((p) => p.type === type)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}T${get('hour')}:${get('minute')}:${get('second')}`;
}

/**
 * The single lifecycle transition primitive. Runs inside the caller's
 * transaction; returns the moved attempt row.
 */
export async function transitionAttemptTx(
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  request: AttemptTransitionRequest,
): Promise<lms_quiz_attempts> {
  if (
    !(ATTEMPT_TRANSITION_SOURCES as readonly string[]).includes(request.source)
  ) {
    refuse('SOURCE_NOT_A_LIFECYCLE_ACTOR', attempt);
  }
  if (!isAttemptStatus(attempt.status) || !isAttemptStatus(request.to))
    refuse('UNKNOWN_STATUS', attempt);
  const from = attempt.status as AttemptStatus;
  if (!attemptTransitionAllowed(from, request.to))
    refuse('TRANSITION_NOT_ALLOWED', attempt);
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const moved = await tx.lms_quiz_attempts.updateMany({
    where: {
      id: attempt.id,
      ...scope,
      student_id: learner.studentId,
      status: from,
      row_version: attempt.row_version,
    },
    data: {
      status: request.to,
      row_version: { increment: 1 },
      updated_at: request.now,
    },
  });
  if (moved.count !== 1) {
    logger.warn({ signal: 'attempt_transition_cas_lost' });
    refuse('CONCURRENT_TRANSITION', attempt);
  }
  const versionNo = attempt.row_version + 1;
  await tx.lms_attempt_transitions.create({
    data: {
      ...scope,
      attempt_id: attempt.id,
      version_no: versionNo,
      operation_id: LMS_OPERATION.quizAttemptTransition,
      from_status: from,
      to_status: request.to,
      actor_id: request.actorId,
      source: request.source,
    },
  });
  if (isTerminalAttemptStatus(request.to) && !isTerminalAttemptStatus(from)) {
    await writeReceipt(tx, learner, attempt, request, versionNo);
  }
  await writeQuizAudit(
    tx,
    learner,
    `quiz.attempt_${request.to.toLowerCase()}`,
    'lms_quiz_attempt',
    attempt.id,
  );
  return {
    ...attempt,
    status: request.to,
    row_version: versionNo,
    updated_at: request.now,
  };
}

async function writeReceipt(
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  request: AttemptTransitionRequest,
  versionNo: number,
): Promise<void> {
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const version = await tx.lms_quiz_versions.findFirst({
    where: { ...scope, id: attempt.quiz_version_id },
    select: { policy_version_id: true },
  });
  const policy = version
    ? await tx.lms_quiz_policy_versions.findFirst({
        where: { ...scope, id: version.policy_version_id },
        select: { local_timezone: true, calendar_version: true },
      })
    : null;
  if (!policy) refuse('POLICY_NOT_FOUND', attempt);
  const finalMs = monotonicMs();
  await tx.lms_attempt_receipts.create({
    data: {
      ...scope,
      attempt_id: attempt.id,
      final_status: request.to,
      operation_id: LMS_OPERATION.quizAttemptReceipt,
      submitted_at: request.now,
      local_value: localInstantValue(request.now, policy.local_timezone),
      local_timezone: policy.local_timezone,
      calendar_version: policy.calendar_version,
      source: request.source,
      student_id: attempt.student_id,
      quiz_version_id: attempt.quiz_version_id,
      learner_relationship_version: attempt.learner_relationship_version,
      started_at: attempt.started_at,
      deadline_at: attempt.deadline_at,
      monotonic_start_ms: attempt.monotonic_start_ms,
      monotonic_final_ms:
        finalMs > attempt.monotonic_start_ms
          ? finalMs
          : attempt.monotonic_start_ms,
      transition_version_no: versionNo,
    },
  });
}

// ------------------------------------------------------- deadline handling

/**
 * Which terminal status the server deadline produces. Neither the feature spec
 * nor BLUEPRINT.md (line 6230 only lists the states) decides between
 * AUTO_SUBMITTED and EXPIRED, and the policy version carries only an opaque
 * attempt_policy_ref, not an explicit field. Deny by default: no status is
 * chosen, so the attempt is left unchanged and the read reports deadline_passed.
 * TODO(O-71-attempt-finalization): resolve from an explicit, signed attempt
 * policy field once the school policy (LB-07) names it.
 */
export function deadlineFinalStatus(_policy: {
  attempt_policy_ref: string;
}): 'AUTO_SUBMITTED' | 'EXPIRED' | null {
  return null;
}

export function deadlineReached(
  attempt: Pick<lms_quiz_attempts, 'status' | 'deadline_at'>,
  now: Date,
): boolean {
  return (
    (attempt.status === 'AUTHORIZED' || attempt.status === 'IN_PROGRESS') &&
    now.getTime() >= attempt.deadline_at.getTime()
  );
}

/**
 * Called on GET /lms/attempts/:id and PUT /lms/attempts/:id/answers/:questionId
 * before answering. When the server deadline has passed on a still-open
 * attempt, the attempt is finalized through transitionAttemptTx if (and only
 * if) the policy resolves an explicit final status; otherwise it is returned
 * unchanged (deny by default). Answer entries are never touched.
 */
export async function finalizeAtDeadline(
  prisma: PrismaService,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  now: Date,
): Promise<lms_quiz_attempts> {
  if (!deadlineReached(attempt, now)) return attempt;
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const version = await prisma.lms_quiz_versions.findFirst({
    where: { ...scope, id: attempt.quiz_version_id },
    select: { policy_version_id: true },
  });
  const policy = version
    ? await prisma.lms_quiz_policy_versions.findFirst({
        where: { ...scope, id: version.policy_version_id },
        select: { attempt_policy_ref: true },
      })
    : null;
  const to = policy ? deadlineFinalStatus(policy) : null;
  if (!to) {
    logger.warn({ signal: 'attempt_deadline_finalization_undecided' });
    return attempt;
  }
  try {
    return await prisma.$transaction((tx) =>
      transitionAttemptTx(tx, learner, attempt, {
        to,
        source: 'server.deadline',
        actorId: learner.userId,
        now,
      }),
    );
  } catch (error) {
    if (
      !(error instanceof DomainException) ||
      error.details?.reason !== 'CONCURRENT_TRANSITION'
    )
      throw error;
    // A concurrent reader finalized first; return the stored outcome.
    const current = await prisma.lms_quiz_attempts.findFirst({
      where: { id: attempt.id, ...scope, student_id: learner.studentId },
    });
    return current ?? attempt;
  }
}

// ------------------------------------------- disabled lifecycle callers
/*
 * CONFLICTED, ABANDONED and INVALIDATED have no route in the feature spec's
 * API table, so they exist only as primitive callers with no controller route
 * (disabled). Open questions: O-71-attempt-conflicted-trigger (which server
 * reconciliation marks an attempt conflicted), O-71-attempt-abandon-actor and
 * O-71-attempt-invalidate-actor (which reviewed staff capability may abandon or
 * invalidate an attempt). Learner submission (SUBMITTED) belongs to
 * BPB-LMS-QUIZ-JOURNEY and has no route here either.
 */
export function markAttemptConflictedTx(
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  now: Date,
) {
  return transitionAttemptTx(tx, learner, attempt, {
    to: 'CONFLICTED',
    source: 'server.conflict',
    actorId: learner.userId,
    now,
  });
}

export function abandonAttemptTx(
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  actorId: string,
  now: Date,
) {
  return transitionAttemptTx(tx, learner, attempt, {
    to: 'ABANDONED',
    source: 'server.abandon',
    actorId,
    now,
  });
}

export function invalidateAttemptTx(
  tx: QuizTx,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  actorId: string,
  now: Date,
) {
  return transitionAttemptTx(tx, learner, attempt, {
    to: 'INVALIDATED',
    source: 'server.invalidation',
    actorId,
    now,
  });
}
