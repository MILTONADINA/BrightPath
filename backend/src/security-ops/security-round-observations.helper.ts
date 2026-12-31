import type { PrismaService } from '../prisma/prisma.service';
import { requireUnrevokedRoundAssignment } from './security-round-assignment-lifecycle.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluateRoundCompletion,
  parseRoundCompletionRule,
  projectRoundObservation,
} from '../common/graph-security-operations-policy-helper';
import {
  securityRecordNotFound,
  type SecurityActor,
} from './security-operations.helper';

/**
 * Round assignment and observation helpers (FR-010..FR-012). The officer is
 * always the session principal; an observation is accepted only against an
 * assignment of THAT officer in the actor's leaf school. Supervisors and
 * administrators read but never write on another officer's behalf.
 */

/** Upper bound of one round's observation read (30 checkpoints + replays). */
export const ROUND_OBSERVATION_READ_CAP = 300;

export type RoundAssignmentRow = {
  id: string;
  round_id: string;
  officer_id: string;
  window_start: Date;
  window_end: Date;
  required_checkpoints: string[];
  completion_rule: unknown;
  created_at: Date;
};

export type RoundObservationRow = {
  id: string;
  round_id: string;
  officer_id: string;
  checkpoint: string;
  captured_at: Date;
  synced_at: Date;
  location_present: boolean;
  late: boolean;
  status: string;
  request_digest: string;
};

/**
 * The caller's own assignment for `roundId`. Another officer's round in the
 * same school answers ROUND_NOT_ASSIGNED (no exception for any role); a round
 * outside the school, or none at all, is the non-disclosing 404.
 */
export async function requireOwnRoundAssignment(
  prisma: Pick<
    PrismaService,
    'security_round_assignments' | 'security_round_assignment_revocations'
  >,
  actor: SecurityActor,
  roundId: string,
): Promise<RoundAssignmentRow> {
  const scope = { tenant_id: actor.tenantId, organization_id: actor.schoolId };
  const own = await prisma.security_round_assignments.findFirst({
    where: { ...scope, round_id: roundId, officer_id: actor.userId },
  });
  if (own) {
    await requireUnrevokedRoundAssignment(prisma, actor, own.id);
    return own;
  }
  const other = await prisma.security_round_assignments.findFirst({
    where: { ...scope, round_id: roundId },
    select: { id: true },
  });
  if (other) throw roundNotAssigned();
  throw securityRecordNotFound();
}

/**
 * Marks a refusal as proven no-effect, so IdempotencyInterceptor releases the
 * key (feature 33, effect contract for round observation refusals). Only for a
 * refusal raised while this request has written nothing: a caller that has
 * already committed a write must not use the two factories below.
 */
function beforeAnyWrite(refusal: DomainException): DomainException {
  return Object.assign(refusal, { provenNoEffect: true as const });
}

export function roundNotAssigned(): DomainException {
  return beforeAnyWrite(
    new DomainException(
      ErrorCode.SECURITY_ROUND_NOT_ASSIGNED,
      'This round is not assigned to you',
    ),
  );
}

export function roundTimeAhead(serverNow: Date): DomainException {
  return beforeAnyWrite(
    new DomainException(
      ErrorCode.SYNC_ROUND_TIME_AHEAD,
      'captured_at cannot be more than 5 minutes in the future',
      { corrected_captured_at: serverNow.toISOString() },
    ),
  );
}

/**
 * The officer's view of one assigned round: server-computed completion from
 * provenance (never from sync time or row count) and the officer's OWN
 * observations only - no other officer, learner or location.
 */
export function roundView(
  assignment: RoundAssignmentRow,
  observations: readonly RoundObservationRow[],
) {
  const verdict = evaluateRoundCompletion({
    requiredCheckpoints: assignment.required_checkpoints,
    windowStart: assignment.window_start,
    windowEnd: assignment.window_end,
    rule: parseRoundCompletionRule(assignment.completion_rule),
    observations: observations.map((o) => ({
      checkpoint: o.checkpoint,
      capturedAt: o.captured_at,
      locationPresent: o.location_present,
      late: o.late,
    })),
  });
  return {
    round_id: assignment.round_id,
    window_start: assignment.window_start,
    window_end: assignment.window_end,
    required_checkpoints: assignment.required_checkpoints,
    state: verdict.state,
    progress: verdict.progressText,
    observed: verdict.observed,
    required: verdict.required,
    missing: verdict.missing,
    non_qualifying: verdict.nonQualifying,
    observations: observations.map(projectRoundObservation),
  };
}
