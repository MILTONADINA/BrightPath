import { Prisma, type lms_quiz_policy_versions } from '@prisma/client';
import type { PolicyFacts } from '../common/graph-lms-quiz-model-policy-helper';
import type { LmsQuizPolicyBindDto } from './dto/lms-quiz-model.dto';
import type { QuizScope } from './lms-quiz-model.helper';
import { decimalToWire } from './lms-quiz-exact-decimal.helper';

/**
 * BPB-LMS-QUIZ-MODEL policy-version mapping (FR-002). Every policy input is a
 * required versioned reference; the maximum score is an exact decimal string
 * converted with Prisma.Decimal (never a JS number).
 */
export function policyCreateData(
  scope: QuizScope,
  quizId: string,
  versionNo: number,
  dto: LmsQuizPolicyBindDto,
  opensAt: Date,
  closesAt: Date,
): Prisma.lms_quiz_policy_versionsUncheckedCreateInput {
  return {
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    quiz_id: quizId,
    version_no: versionNo,
    max_score: new Prisma.Decimal(dto.max_score),
    score_unit: dto.score_unit,
    score_precision: dto.score_precision,
    scoring_policy_ref: dto.scoring_policy_ref,
    publication_policy_ref: dto.publication_policy_ref,
    timing_policy_ref: dto.timing_policy_ref,
    accommodation_policy_ref: dto.accommodation_policy_ref,
    attempts_allowed: dto.attempts_allowed,
    attempt_policy_ref: dto.attempt_policy_ref,
    delivery_policy_ref: dto.delivery_policy_ref,
    integrity_policy_ref: dto.integrity_policy_ref,
    proctoring_review_ref: dto.proctoring_review_ref ?? null,
    explanation_policy: dto.explanation_policy,
    duration_seconds: dto.duration_seconds,
    opens_at: opensAt,
    closes_at: closesAt,
    opens_inclusive: dto.opens_inclusive,
    closes_inclusive: dto.closes_inclusive,
    local_timezone: dto.local_timezone,
    calendar_version: dto.calendar_version,
    bound_by: scope.userId,
    intent_id: dto.intent_id,
  };
}

/** Stored row to the pure-helper facts shape (decimal kept as a string). */
export function policyFacts(row: lms_quiz_policy_versions): PolicyFacts {
  return {
    max_score: decimalToWire(row.max_score),
    score_unit: row.score_unit,
    score_precision: row.score_precision,
    scoring_policy_ref: row.scoring_policy_ref,
    publication_policy_ref: row.publication_policy_ref,
    timing_policy_ref: row.timing_policy_ref,
    accommodation_policy_ref: row.accommodation_policy_ref,
    attempts_allowed: row.attempts_allowed,
    attempt_policy_ref: row.attempt_policy_ref,
    delivery_policy_ref: row.delivery_policy_ref,
    integrity_policy_ref: row.integrity_policy_ref,
    explanation_policy: row.explanation_policy,
    duration_seconds: row.duration_seconds,
    opens_at: row.opens_at,
    closes_at: row.closes_at,
    opens_inclusive: row.opens_inclusive,
    closes_inclusive: row.closes_inclusive,
    local_timezone: row.local_timezone,
    calendar_version: row.calendar_version,
  };
}

export function policyView(row: lms_quiz_policy_versions) {
  const facts = policyFacts(row);
  return {
    id: row.id,
    quiz_id: row.quiz_id,
    version_no: row.version_no,
    ...facts,
    proctoring_review_ref: row.proctoring_review_ref,
    opens_at: row.opens_at.toISOString(),
    closes_at: row.closes_at.toISOString(),
    created_at: row.created_at.toISOString(),
  };
}
