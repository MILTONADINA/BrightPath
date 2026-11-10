import { createHash } from 'crypto';
import type { CommModerationStepResponseDto } from '../dto/comm-moderation.dto';

/**
 * features/feature-09 FR-007, FR-008, FR-011 (BP-COMMS-MODERATE-001,
 * BP-COMMS-MODERATION-APPEAL-001, BP-COMMS-MODERATION-TRIAGE-001). Pure rules of the
 * moderation case. A case is a report plus append-only steps; its state is derived from
 * the steps, never stored, so a report alone can never impose anything.
 */

export type ModerationKind = 'TRIAGE' | 'DECISION' | 'APPEAL' | 'OUTCOME';
export type ModerationState =
  | 'reported'
  | 'triaged'
  | 'closed'
  | 'decided_violation'
  | 'appealed'
  | 'appeal_resolved';

export const MODERATION_CASE_UNAVAILABLE = 'MODERATION_CASE_UNAVAILABLE';
export const MODERATION_STEP_NOT_ALLOWED = 'MODERATION_STEP_NOT_ALLOWED';
export const MODERATION_ACTOR_CONFLICTED = 'MODERATION_ACTOR_CONFLICTED';
export const MODERATION_REVIEWER_NOT_INDEPENDENT =
  'MODERATION_REVIEWER_NOT_INDEPENDENT';
export const MODERATION_APPEAL_NOT_PARTY = 'MODERATION_APPEAL_NOT_PARTY';
export const MODERATION_INTENT_REUSED = 'MODERATION_INTENT_REUSED';
export const MODERATION_CONCURRENT_STEP = 'MODERATION_CONCURRENT_STEP';

/** The state a case must be in for each step kind to be allowed. */
export const REQUIRED_STATE: Record<ModerationKind, ModerationState> = {
  TRIAGE: 'reported',
  DECISION: 'triaged',
  APPEAL: 'decided_violation',
  OUTCOME: 'appealed',
};

export interface ModerationStepRow {
  id: string;
  seq: number;
  kind: string;
  outcome: string;
  actor_id: string;
  reasons: string;
  created_at: Date;
}

export function deriveModerationState(
  steps: readonly Pick<ModerationStepRow, 'seq' | 'kind' | 'outcome'>[],
): ModerationState {
  let state: ModerationState = 'reported';
  for (const step of [...steps].sort((a, b) => a.seq - b.seq)) {
    if (step.kind === 'TRIAGE') {
      state = step.outcome === 'accept' ? 'triaged' : 'closed';
    } else if (step.kind === 'DECISION') {
      state = step.outcome === 'violation' ? 'decided_violation' : 'closed';
    } else if (step.kind === 'APPEAL') {
      state = 'appealed';
    } else if (step.kind === 'OUTCOME') {
      state = 'appeal_resolved';
    }
  }
  return state;
}

/** The reporter and the author of the reported message may not act on or view a case. */
export function isConflictedActor(
  actorId: string,
  parties: { reporterId: string; senderId: string },
): boolean {
  return actorId === parties.reporterId || actorId === parties.senderId;
}

/** An appeal reviewer must differ from the actor who made the challenged decision. */
export function isDecisionActor(
  actorId: string,
  steps: readonly Pick<ModerationStepRow, 'kind' | 'actor_id'>[],
): boolean {
  return steps.some(
    (step) => step.kind === 'DECISION' && step.actor_id === actorId,
  );
}

export function stepDigest(args: {
  reportId: string;
  kind: ModerationKind;
  outcome: string;
  reasons: string;
}): string {
  return createHash('sha256')
    .update(
      JSON.stringify([args.reportId, args.kind, args.outcome, args.reasons]),
    )
    .digest('hex');
}

/** The projection returned to a reviewer: no actor id, no reported content. */
export function toStepResponse(
  row: ModerationStepRow,
): CommModerationStepResponseDto {
  return {
    id: row.id,
    seq: row.seq,
    kind: row.kind,
    outcome: row.outcome,
    reasons: row.reasons,
    created_at: row.created_at,
  };
}
