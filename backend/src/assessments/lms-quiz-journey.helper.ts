import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'crypto';
import type { Prisma } from '@prisma/client';
import { UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  scopeCoversOrganization,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  remainingMs,
  type LmsAttemptRefusal,
  type LmsQuizPublishReason,
} from '../common/graph-lms-quiz-journey-policy-helper';
import type {
  LmsQuizJourneyAttemptDto,
  LmsQuizJourneyPublicationDto,
  LmsQuizJourneyQuestionRefDto,
} from './dto/lms-quiz-journey.dto';
import { signalAuthorizationDenied } from './lms-quiz-journey-signals.helper';

/**
 * Shared authority, refusal, digest and mapping helpers for BPB-LMS-QUIZ-JOURNEY (feature 70).
 * Every backend query carries tenant + leaf-school predicates (service_role bypasses RLS).
 */

/** Staff who may hold quiz capabilities; each also needs a live class/subject assignment. */
export const LMS_QUIZ_STAFF_ROLES = [
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.HOD,
  UserRole.HOD_TVET,
  UserRole.DEPUTY_ACADEMICS,
  UserRole.DIRECTOR_OF_STUDIES,
] as const;

/** The role gate's own refusal, which the staff list answers a caller it does not admit. */
export function quizListRefused(): ForbiddenException {
  return new ForbiddenException({
    statusCode: 403,
    error: 'Forbidden',
    code: ErrorCode.OPERATION_NOT_PERMITTED,
    message: `Insufficient permissions. Required: ${LMS_QUIZ_STAFF_ROLES.join(' or ')}`,
  });
}

/** Learner routes: the learner relationship is checked per request, never from the role. */
export const LMS_QUIZ_LEARNER_ROLES = [UserRole.STUDENT] as const;

export type LmsQuizJourneyRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

/** Answer entry body cap (API Requirements: at most 16 KiB). */
export const LMS_ANSWER_MAX_BYTES = 16 * 1024;

/** One body for unknown, foreign, sibling-school and other-learner records (no existence leak). */
export function lmsQuizNotFound(): NotFoundException {
  return new NotFoundException('Quiz record not found');
}

export function assertLmsSchoolInScope(
  scope: ActorOrganizationScope | undefined,
  organizationId: string,
): void {
  if (!scope || !scopeCoversOrganization(scope, organizationId)) {
    throw lmsQuizNotFound();
  }
}

const IDEMPOTENCY_KEY = /^[A-Za-z0-9_-]{8,128}$/;

export function requireLmsIdempotencyKey(key?: string): string {
  if (!key || !IDEMPOTENCY_KEY.test(key)) {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

/** Semantic digest of an intent: same intent id with a different digest is a reuse conflict. */
export function lmsRequestDigest(parts: Record<string, unknown>): string {
  const canonical = JSON.stringify(
    Object.keys(parts)
      .sort()
      .map((k) => [k, parts[k] ?? null]),
  );
  return createHash('sha256').update(canonical).digest('hex');
}

export function assertSameIntentDigest(stored: string, digest: string): void {
  if (stored !== digest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent was already used for a different change.',
    });
  }
}

export function notPublishable(
  reasons: LmsQuizPublishReason[],
): DomainException {
  return new DomainException(
    ErrorCode.LMS_QUIZ_NOT_PUBLISHABLE,
    'The quiz cannot be published.',
    { reasons },
  );
}

/** Attempt refusals deny without allocating. Relationship/cohort failures answer 404 (no leak). */
export function attemptRefused(refusal: LmsAttemptRefusal): Error {
  signalAuthorizationDenied('lms.attempt.start', refusal);
  if (refusal === 'RELATIONSHIP_NOT_CURRENT' || refusal === 'NOT_IN_COHORT') {
    return lmsQuizNotFound();
  }
  return new DomainException(
    ErrorCode.LMS_ATTEMPT_NOT_AUTHORIZED,
    'This attempt is not authorized.',
    { reason: refusal },
  );
}

export function attemptExpired(): DomainException {
  return new DomainException(
    ErrorCode.LMS_ATTEMPT_EXPIRED,
    'The attempt deadline has passed.',
  );
}

export function attemptAlreadyFinal(status: string): DomainException {
  return new DomainException(
    ErrorCode.LMS_ATTEMPT_ALREADY_FINAL,
    'This attempt is already final.',
    { status },
  );
}

export function sequenceGap(expectedSequence: number): DomainException {
  return new DomainException(
    ErrorCode.LMS_ATTEMPT_SEQUENCE_GAP,
    'An earlier answer save is missing. Resend from the expected sequence.',
    { expected_sequence: expectedSequence },
  );
}

export function answerTooLarge(response: unknown): boolean {
  return (
    Buffer.byteLength(JSON.stringify(response), 'utf8') > LMS_ANSWER_MAX_BYTES
  );
}

/** Audit fact on the same transaction as the effect (BP-AUDIT-ATOMICITY-001). Ids only. */
export async function writeLmsQuizAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  tenantId: string,
  userId: string,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, string | number | null>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: userId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes,
      status: 'success',
    },
  });
}

export type LmsPublicationRow = {
  id: string;
  quiz_id: string;
  version_no: number;
  cohort_size: number;
  window_opens_at: Date;
  window_closes_at: Date;
  timezone: string;
  question_snapshot: Prisma.JsonValue;
  created_at: Date;
};

export function parseQuestionSnapshot(
  json: Prisma.JsonValue,
): LmsQuizJourneyQuestionRefDto[] {
  if (!Array.isArray(json)) return [];
  return json.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const o = item as Record<string, unknown>;
    if (
      typeof o.question_id !== 'string' ||
      typeof o.question_version_id !== 'string' ||
      typeof o.position !== 'number'
    ) {
      return [];
    }
    return [
      {
        question_id: o.question_id,
        question_version_id: o.question_version_id,
        position: o.position,
      },
    ];
  });
}

export function toPublicationDto(
  row: LmsPublicationRow,
): LmsQuizJourneyPublicationDto {
  return {
    id: row.id,
    quiz_id: row.quiz_id,
    version_no: row.version_no,
    cohort_size: row.cohort_size,
    window_opens_at: row.window_opens_at.toISOString(),
    window_closes_at: row.window_closes_at.toISOString(),
    timezone: row.timezone,
    question_count: parseQuestionSnapshot(row.question_snapshot).length,
    published_at: row.created_at.toISOString(),
  };
}

export type LmsAttemptRow = {
  id: string;
  publication_id: string;
  attempt_no: number;
  status: string;
  server_started_at: Date;
  server_deadline_at: Date;
  last_sequence: number;
  final_at: Date | null;
};

/** Never carries a score, explanation or key: results are a separate, policy-gated operation. */
export function toAttemptDto(
  row: LmsAttemptRow,
  serverNow: Date,
  questions?: LmsQuizJourneyQuestionRefDto[],
): LmsQuizJourneyAttemptDto {
  return {
    attempt_id: row.id,
    publication_id: row.publication_id,
    attempt_no: row.attempt_no,
    status: row.status,
    server_now: serverNow.toISOString(),
    server_started_at: row.server_started_at.toISOString(),
    deadline_at: row.server_deadline_at.toISOString(),
    remaining_ms: remainingMs(row.server_deadline_at, serverNow),
    last_sequence: row.last_sequence,
    final_at: row.final_at ? row.final_at.toISOString() : null,
    results_available: false,
    ...(questions ? { questions } : {}),
  };
}

export const LMS_ATTEMPT_SELECT = {
  id: true,
  publication_id: true,
  learner_id: true,
  attempt_no: true,
  status: true,
  server_started_at: true,
  base_deadline_at: true,
  server_deadline_at: true,
  extension_seconds_total: true,
  last_sequence: true,
  monotonic_samples: true,
  final_at: true,
  row_version: true,
} as const;
