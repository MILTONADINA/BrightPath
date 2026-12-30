import type { Logger } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_QUIZ_MAX_QUESTIONS_PER_VERSION,
  validateAccessibility,
  validateQuestionPayload,
  type LmsQuestionType,
  type SchemaVerdict,
} from './lms-quiz-question-schema.helper';
import {
  decimalPlaces,
  decimalToWire,
  parseExactDecimal,
  sumExactDecimals,
} from './lms-quiz-exact-decimal.helper';
import type { QuizScope, QuizTx } from './lms-quiz-model.helper';
import type { LmsQuizQuestionCreateDto } from './dto/lms-quiz-model.dto';

/**
 * Pre-write checks for a new typed question (FR-003, US-71.2): schema per
 * type, accessibility text alternative and semantics-preserving variants,
 * exact positive points, the per-version question bound and a running total
 * that can never exceed the bound policy maximum. Refusals carry the failing
 * path and emit `question_schema_invalid` with type and path code only.
 */
export async function assertQuestionAuthorable(
  tx: QuizTx,
  scope: QuizScope,
  quizId: string,
  dto: LmsQuizQuestionCreateDto,
  existing: ReadonlyArray<{ points: { toString(): string } }>,
  logger: Logger,
): Promise<void> {
  if (existing.length >= LMS_QUIZ_MAX_QUESTIONS_PER_VERSION) {
    refuse(logger, dto.question_type, {
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      path: 'quiz',
      reason: 'TOO_MANY_QUESTIONS',
    });
  }
  const payload = validateQuestionPayload(
    dto.question_type,
    dto.prompt,
    dto.payload,
  );
  if (!payload.ok) refuse(logger, dto.question_type, payload);
  const access = validateAccessibility(
    dto.question_type as LmsQuestionType,
    dto.payload,
    dto.accessibility,
  );
  if (!access.ok) refuse(logger, dto.question_type, access);
  const points = parseExactDecimal(dto.points);
  if (points === null) {
    refuse(logger, dto.question_type, {
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      path: 'points',
      reason: 'NOT_EXACT',
    });
  }
  // Zero points need a rubric permission; no stored permission exists yet.
  if (points === 0n) {
    refuse(logger, dto.question_type, {
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      path: 'points',
      reason: 'ZERO_POINTS_NOT_PERMITTED',
    });
  }
  const policy = await tx.lms_quiz_policy_versions.findFirst({
    where: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      quiz_id: quizId,
    },
    orderBy: { version_no: 'desc' },
    select: { max_score: true, score_precision: true },
  });
  if (!policy) return;
  const places = decimalPlaces(dto.points);
  if (places === null || places > policy.score_precision) {
    refuse(logger, dto.question_type, {
      ok: false,
      code: 'QUESTION_SCHEMA_INVALID',
      path: 'points',
      reason: 'PRECISION_EXCEEDED',
    });
  }
  const total = sumExactDecimals([
    ...existing.map((q) => decimalToWire(q.points)),
    dto.points,
  ]);
  const max = parseExactDecimal(decimalToWire(policy.max_score));
  if (total === null || max === null || total > max) {
    throw new DomainException(
      ErrorCode.QUESTION_POINTS_MISMATCH,
      'Question points exceed the quiz maximum',
      {
        path: 'points',
      },
    );
  }
}

function refuse(
  logger: Logger,
  questionType: string,
  verdict: SchemaVerdict,
): never {
  const path = verdict.ok ? 'unknown' : verdict.path;
  const reason = verdict.ok ? 'UNKNOWN' : verdict.reason;
  logger.warn({
    signal: 'question_schema_invalid',
    question_type: questionType,
    reason,
  });
  throw new DomainException(
    ErrorCode.QUESTION_SCHEMA_INVALID,
    'Question payload is invalid',
    { path, reason },
  );
}
