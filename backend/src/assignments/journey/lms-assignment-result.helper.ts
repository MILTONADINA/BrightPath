import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  type JourneyAssignmentScope,
  journeyNotFound,
  resolveJourneyAssignment,
} from '../lms-assignment-journey.helper';
import type { LmsJourneyResultAction } from '../dto/lms-assignment-journey.dto';
import { resolveEffectiveAssessmentPolicy } from './lms-assignment-lateness.policy';
import { GRADER_VISIBLE_ATTEMPT_STATES } from './lms-assignment-attempt.helper';
import { journeyAuditInTx } from './lms-assignment-journey-audit.helper';
import {
  type JourneyDeliveryState,
  deliveryStateFromProvider,
} from './lms-assignment-notification.helper';

export type ResultState = 'DRAFT' | 'RETURNED' | 'PUBLISHED';
export const LEARNER_VISIBLE_RESULT_STATES: readonly string[] = [
  'RETURNED',
  'PUBLISHED',
];

export interface ScopedAttempt {
  scope: JourneyAssignmentScope;
  attempt: {
    id: string;
    student_id: string;
    organization_id: string;
    policy_version: number;
  };
}

/**
 * A feature 65 attempt (DC-1: lms_assignment_attempts) plus its assignment scope. A draft, an
 * attempt in another tenant or leaf, or one whose assignment moved leaf answers the same 404
 * (FR-008: no existence leak).
 */
export async function resolveScopedAttempt(
  prisma: PrismaService,
  tenantId: string,
  attemptId: string,
): Promise<ScopedAttempt> {
  const row = await prisma.lms_assignment_attempts.findFirst({
    where: {
      id: attemptId,
      tenant_id: tenantId,
      state: { in: [...GRADER_VISIBLE_ATTEMPT_STATES] },
    },
    select: {
      id: true,
      assignment_id: true,
      student_id: true,
      organization_id: true,
      policy_version: true,
    },
  });
  if (!row?.organization_id) throw journeyNotFound();
  const scope = await resolveJourneyAssignment(
    prisma,
    tenantId,
    row.assignment_id,
  );
  if (scope.organizationId !== row.organization_id) throw journeyNotFound();
  const attempt = {
    id: row.id,
    student_id: row.student_id,
    organization_id: row.organization_id,
    policy_version: row.policy_version,
  };
  return { scope, attempt };
}

/**
 * Open question 1 (LB-07-ACADEMIC review rule): RETURN and PUBLISH need the school's signed
 * review rule. Until it exists only SAVE (a draft) is possible; nothing is defaulted.
 */
export function resultStateFor(
  action: LmsJourneyResultAction,
  scope: JourneyAssignmentScope,
  now: Date,
): ResultState {
  if (action === 'SAVE') return 'DRAFT';
  const policy = resolveEffectiveAssessmentPolicy(scope, now);
  const allowed =
    action === 'RETURN' ? policy?.allowsReturn : policy?.allowsPublish;
  if (!allowed) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_POLICY_REQUIRED,
      'Returning or publishing a result needs the school review rule.',
    );
  }
  return action === 'RETURN' ? 'RETURNED' : 'PUBLISHED';
}

/** FR-009: exact decimal bounded by the maximum of the attempt's policy version. */
export function boundedScore(
  raw: string,
  maxScore: Prisma.Decimal,
): Prisma.Decimal {
  const score = new Prisma.Decimal(raw);
  if (score.isNegative() || score.gt(maxScore)) {
    throw new DomainException(
      ErrorCode.LMS_ASSIGNMENT_SCORE_OUT_OF_RANGE,
      'The score is outside the assignment maximum.',
      { maxScore: maxScore.toString() },
    );
  }
  return score;
}

export interface WriteResultInput {
  scoped: ScopedAttempt;
  actorId: string;
  intentId: string;
  effectDigest: string;
  resultVersion: number;
  supersedesId: string | null;
  score: Prisma.Decimal;
  feedback: string | null;
  state: ResultState;
  now: Date;
}

/**
 * FR-009: a correction is a new version pointing at the one it supersedes; the earlier row is
 * never updated. In-app is the only channel (O-64-2): a released result is DELIVERED in-app
 * on commit, a draft stays PENDING. Read state lives elsewhere (FR-010).
 */
export async function writeResult(
  tx: Prisma.TransactionClient,
  input: WriteResultInput,
) {
  const { scope, attempt } = input.scoped;
  const released = LEARNER_VISIBLE_RESULT_STATES.includes(input.state);
  const row = await tx.assignment_results.create({
    data: {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      attempt_id: attempt.id,
      result_version: input.resultVersion,
      score: input.score,
      feedback: input.feedback,
      state: input.state,
      supersedes_id: input.supersedesId,
      decided_by: input.actorId,
      intent_id: input.intentId,
      effect_digest: input.effectDigest,
      delivery_state: released ? 'DELIVERED' : 'PENDING',
      delivery_updated_at: released ? input.now : null,
      created_at: input.now,
    },
    select: { id: true, result_version: true, state: true },
  });
  await journeyAuditInTx(tx, {
    tenantId: scope.tenantId,
    organizationId: scope.organizationId,
    actorId: input.actorId,
    action: 'LMS_ASSIGNMENT_RECORD_RESULT',
    resourceType: 'assignment_result',
    resourceId: row.id,
    changes: {
      result_version: row.result_version,
      state: row.state,
      supersedes_id: input.supersedesId,
    },
  });
  return row;
}

/**
 * FR-010: a provider event moves delivery state only. It never writes a read receipt and a
 * read receipt never moves delivery state.
 */
export async function recordResultDeliveryEvent(
  prisma: PrismaService,
  ref: { tenantId: string; organizationId: string; resultId: string },
  outcome: 'ACCEPTED' | 'DELIVERED' | 'FAILED' | 'LOST',
): Promise<JourneyDeliveryState> {
  const state = deliveryStateFromProvider(outcome);
  await prisma.assignment_results.updateMany({
    where: {
      id: ref.resultId,
      tenant_id: ref.tenantId,
      organization_id: ref.organizationId,
    },
    data: { delivery_state: state, delivery_updated_at: new Date() },
  });
  return state;
}

export function resultView(row: {
  id: string;
  result_version: number;
  score: Prisma.Decimal;
  feedback: string | null;
  state: string;
  supersedes_id: string | null;
  delivery_state: string;
  created_at: Date;
}) {
  return {
    resultId: row.id,
    resultVersion: row.result_version,
    score: row.score.toString(),
    feedback: row.feedback,
    state: row.state,
    supersedesId: row.supersedes_id,
    deliveryState: row.delivery_state,
    createdAt: row.created_at.toISOString(),
  };
}
