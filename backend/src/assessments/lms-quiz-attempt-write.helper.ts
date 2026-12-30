import { Logger } from '@nestjs/common';
import { Prisma, type lms_quiz_attempts } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  allocateAttemptNumber,
  attemptAcceptsSaves,
  attemptDeadline,
  readVersionOrder,
  withinAvailability,
} from '../common/graph-lms-quiz-model-policy-helper';
import { validateAnswerResponse } from './lms-quiz-key-answer-schema.helper';
import type { LmsQuestionType } from './lms-quiz-question-schema.helper';
import {
  intentReused,
  isUniqueViolation,
  writeQuizAudit,
} from './lms-quiz-model.helper';
import { latestQuizVersion } from './lms-quiz-version.helper';
import type { LearnerScope } from './lms-quiz-attempt.helper';
import type { LmsQuizAnswerSaveDto } from './dto/lms-quiz-model.dto';
import { LMS_OPERATION } from '../lms/lms-provenance-operations';

/**
 * BPB-LMS-QUIZ-MODEL attempt writes. Allocation (FR-008) runs in a
 * SERIALIZABLE transaction over the learner's attempts on the quiz with the
 * unique (tenant, school, quiz version, learner, attempt_no) key as the final
 * arbiter; the loser of a race re-reads and either replays its own intent or
 * sees the allowance. Answer saves (FR-007) append versioned entries.
 */
const logger = new Logger('LmsQuizAttempts');
const MAX_ALLOCATION_TRIES = 3;

/** Server-side monotonic evidence (milliseconds of the process clock). */
export function monotonicMs(): bigint {
  return process.hrtime.bigint() / 1_000_000n;
}

async function replayAllocation(
  prisma: PrismaService,
  learner: LearnerScope,
  quizId: string,
  intentId: string,
) {
  const prior = await prisma.lms_quiz_attempts.findFirst({
    where: {
      tenant_id: learner.tenantId,
      organization_id: learner.organizationId,
      intent_id: intentId,
    },
  });
  if (!prior) return null;
  if (prior.student_id !== learner.studentId || prior.quiz_id !== quizId)
    intentReused();
  return prior;
}

export async function allocateAttemptTx(
  prisma: PrismaService,
  learner: LearnerScope,
  quizId: string,
  intentId: string,
  relationshipVersion: number,
): Promise<lms_quiz_attempts> {
  for (let attemptTry = 0; attemptTry < MAX_ALLOCATION_TRIES; attemptTry += 1) {
    const replay = await replayAllocation(prisma, learner, quizId, intentId);
    if (replay) return replay;
    try {
      return await prisma.$transaction(
        (tx) =>
          allocateOnce(tx, learner, quizId, intentId, relationshipVersion),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      logger.warn({ signal: 'attempt_allocation_conflict' });
    }
  }
  const replay = await replayAllocation(prisma, learner, quizId, intentId);
  if (replay) return replay;
  throw new DomainException(
    ErrorCode.QUIZ_INTENT_CONFLICT,
    'Concurrent allocation; retry with the same intent',
  );
}

async function allocateOnce(
  tx: Prisma.TransactionClient,
  learner: LearnerScope,
  quizId: string,
  intentId: string,
  relationshipVersion: number,
): Promise<lms_quiz_attempts> {
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const version = await latestQuizVersion(tx, learner, quizId);
  if (!version)
    throw new DomainException(
      ErrorCode.QUIZ_NOT_PUBLISHED,
      'Quiz is not published',
    );
  const policy = await tx.lms_quiz_policy_versions.findFirst({
    where: { ...scope, id: version.policy_version_id },
  });
  if (!policy)
    throw new DomainException(
      ErrorCode.QUIZ_NOT_PUBLISHED,
      'Quiz is not published',
    );
  const now = new Date();
  if (!withinAvailability(policy, now))
    throw new DomainException(ErrorCode.QUIZ_WINDOW_CLOSED, 'Quiz is not open');
  const existing = await tx.lms_quiz_attempts.findMany({
    where: { ...scope, quiz_id: quizId, student_id: learner.studentId },
    select: { attempt_no: true },
    take: 101,
  });
  const verdict = allocateAttemptNumber(
    existing.map((a) => a.attempt_no),
    policy.attempts_allowed,
  );
  if (!verdict.ok)
    throw new DomainException(
      ErrorCode.ATTEMPT_ALLOWANCE_EXHAUSTED,
      'Attempt allowance exhausted',
    );
  const deadline = attemptDeadline(
    now,
    policy.duration_seconds,
    policy.closes_at,
  );
  if (deadline.getTime() <= now.getTime())
    throw new DomainException(ErrorCode.QUIZ_WINDOW_CLOSED, 'Quiz is not open');
  const attempt = await tx.lms_quiz_attempts.create({
    data: {
      ...scope,
      quiz_id: quizId,
      quiz_version_id: version.id,
      student_id: learner.studentId,
      attempt_no: verdict.attemptNo,
      learner_relationship_version: relationshipVersion,
      status: 'AUTHORIZED',
      intent_id: intentId,
      started_at: now,
      deadline_at: deadline,
      monotonic_start_ms: monotonicMs(),
    },
  });
  await tx.lms_attempt_transitions.create({
    data: {
      ...scope,
      attempt_id: attempt.id,
      version_no: 1,
      operation_id: LMS_OPERATION.quizAttemptTransition,
      from_status: null,
      to_status: 'AUTHORIZED',
      actor_id: learner.userId,
      source: 'server.allocation',
    },
  });
  await writeQuizAudit(
    tx,
    learner,
    'quiz.attempt_allocated',
    'lms_quiz_attempt',
    attempt.id,
  );
  return attempt;
}

export async function saveAnswerTx(
  prisma: PrismaService,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
  questionId: string,
  dto: LmsQuizAnswerSaveDto,
) {
  const scope = {
    tenant_id: learner.tenantId,
    organization_id: learner.organizationId,
  };
  const view = (e: {
    question_version: number;
    sequence_no: number;
    state: string;
    created_at: Date;
  }) => ({
    attempt_id: attempt.id,
    question_id: questionId,
    question_version: e.question_version,
    sequence_no: e.sequence_no,
    state: e.state,
    saved_at: e.created_at.toISOString(),
  });
  const prior = await prisma.lms_answer_entries.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
  });
  if (prior) {
    if (
      prior.attempt_id !== attempt.id ||
      prior.question_id !== questionId ||
      prior.sequence_no !== dto.sequence_no
    ) {
      intentReused();
    }
    return view(prior);
  }
  const now = new Date();
  if (!attemptAcceptsSaves(attempt.status, attempt.deadline_at, now)) {
    const deadlinePassed = now.getTime() >= attempt.deadline_at.getTime();
    // Refused loudly with the reason so the client keeps its local copy; the
    // stored entries are untouched (US-71.5).
    logger.warn({
      signal: 'attempt_save_refused',
      deadline_passed: deadlinePassed,
    });
    throw new DomainException(
      ErrorCode.ATTEMPT_NOT_ACTIVE,
      'Attempt is not accepting answers',
      {
        status: attempt.status,
        deadline_passed: deadlinePassed,
        deadline_at: attempt.deadline_at.toISOString(),
      },
    );
  }
  const version = await prisma.lms_quiz_versions.findFirst({
    where: { ...scope, id: attempt.quiz_version_id },
    select: { question_order: true },
  });
  const bound = readVersionOrder(version?.question_order).find(
    (o) => o.question_id === questionId,
  );
  const question = bound
    ? await prisma.lms_questions.findFirst({
        where: { ...scope, id: questionId, quiz_id: attempt.quiz_id },
        select: { question_type: true, payload: true },
      })
    : null;
  if (!bound || !question)
    throw new DomainException(
      ErrorCode.QUESTION_NOT_FOUND,
      'Question not found',
    );
  const verdict =
    dto.response_type === question.question_type
      ? validateAnswerResponse(
          question.question_type as LmsQuestionType,
          question.payload as Record<string, unknown>,
          dto.response,
        )
      : ({
          ok: false,
          path: 'response_type',
          reason: 'TYPE_CONFUSION',
        } as const);
  if (!verdict.ok) {
    throw new DomainException(
      ErrorCode.QUESTION_SCHEMA_INVALID,
      'Answer does not match the question',
      {
        path: verdict.path,
        reason: verdict.reason,
      },
    );
  }
  try {
    return await prisma.$transaction(async (tx) => {
      const entry = await tx.lms_answer_entries.create({
        data: {
          ...scope,
          attempt_id: attempt.id,
          question_id: questionId,
          question_version: bound.question_version,
          response_type: dto.response_type,
          sequence_no: dto.sequence_no,
          state: 'SAVED',
          response: dto.response as Prisma.InputJsonValue,
          monotonic_ms: monotonicMs(),
          intent_id: dto.intent_id,
        },
      });
      if (attempt.status === 'AUTHORIZED')
        await startAttempt(tx, learner, attempt);
      await writeQuizAudit(
        tx,
        learner,
        'quiz.answer_saved',
        'lms_quiz_attempt',
        attempt.id,
      );
      return view(entry);
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const replay = await prisma.lms_answer_entries.findFirst({
      where: { ...scope, intent_id: dto.intent_id },
    });
    if (
      replay &&
      replay.attempt_id === attempt.id &&
      replay.sequence_no === dto.sequence_no
    )
      return view(replay);
    throw new DomainException(
      ErrorCode.ATTEMPT_ANSWER_SEQUENCE_CONFLICT,
      'Sequence already saved',
    );
  }
}

/** AUTHORIZED -> IN_PROGRESS as a compare-and-set plus a versioned transition. */
async function startAttempt(
  tx: Prisma.TransactionClient,
  learner: LearnerScope,
  attempt: lms_quiz_attempts,
) {
  const moved = await tx.lms_quiz_attempts.updateMany({
    where: {
      id: attempt.id,
      tenant_id: learner.tenantId,
      organization_id: learner.organizationId,
      student_id: learner.studentId,
      status: 'AUTHORIZED',
      row_version: attempt.row_version,
    },
    data: {
      status: 'IN_PROGRESS',
      row_version: { increment: 1 },
      updated_at: new Date(),
    },
  });
  if (moved.count !== 1) return; // a concurrent save already started it
  await tx.lms_attempt_transitions.create({
    data: {
      tenant_id: learner.tenantId,
      organization_id: learner.organizationId,
      attempt_id: attempt.id,
      version_no: attempt.row_version + 1,
      operation_id: LMS_OPERATION.quizAttemptTransition,
      from_status: 'AUTHORIZED',
      to_status: 'IN_PROGRESS',
      actor_id: learner.userId,
      source: 'server.first_save',
    },
  });
}
