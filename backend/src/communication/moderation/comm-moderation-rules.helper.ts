import { createHash } from 'crypto';
import type { CommModerationStepResponseDto } from '../dto/comm-moderation.dto';

/**
 * features/feature-09 FR-007, FR-008, FR-011, FR-010, FR-009 (BP-COMMS-MODERATE-001,
 * BP-COMMS-MODERATION-APPEAL-001, BP-COMMS-MODERATION-TRIAGE-001,
 * BP-COMMS-MODERATION-RESTRICT-001, BP-COMMS-MODERATION-RESTORE-001). Pure rules of the
 * moderation case. A case is a report plus append-only steps; its state is derived from
 * the steps, never stored, so a report alone can never impose anything.
 */

export type ModerationKind =
  'TRIAGE' | 'DECISION' | 'RESTRICTION' | 'APPEAL' | 'OUTCOME' | 'RESTORATION';
export type ModerationState =
  | 'reported'
  | 'triaged'
  | 'closed'
  | 'decided_violation'
  | 'restricted'
  | 'appealed'
  | 'appeal_resolved'
  | 'restored';

export const MODERATION_CASE_UNAVAILABLE = 'MODERATION_CASE_UNAVAILABLE';
export const MODERATION_CASE_CHANGED = 'MODERATION_CASE_CHANGED';
export const MODERATION_REMEDY_TARGET_UNKNOWN =
  'MODERATION_REMEDY_TARGET_UNKNOWN';
export const MODERATION_STEP_NOT_ALLOWED = 'MODERATION_STEP_NOT_ALLOWED';
export const MODERATION_ACTOR_CONFLICTED = 'MODERATION_ACTOR_CONFLICTED';
export const MODERATION_REVIEWER_NOT_INDEPENDENT =
  'MODERATION_REVIEWER_NOT_INDEPENDENT';
export const MODERATION_APPEAL_NOT_PARTY = 'MODERATION_APPEAL_NOT_PARTY';
export const MODERATION_INTENT_REUSED = 'MODERATION_INTENT_REUSED';
export const MODERATION_CONCURRENT_STEP = 'MODERATION_CONCURRENT_STEP';
export const MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT =
  'MODERATION_TRIAGE_ACTOR_CANNOT_RESTRICT';
export const MODERATION_DECISION_UNAVAILABLE =
  'MODERATION_DECISION_UNAVAILABLE';
export const MODERATION_APPEAL_NOT_SUCCESSFUL =
  'MODERATION_APPEAL_NOT_SUCCESSFUL';
export const MODERATION_REMEDY_DUPLICATE = 'MODERATION_REMEDY_DUPLICATE';
/** A message_version remedy that cannot be restored blocks the whole restoration. */
export const MODERATION_VERSION_NOT_RESTORABLE =
  'MODERATION_VERSION_NOT_RESTORABLE';

/** The appeal outcome that makes an appeal successful, so a restoration may follow. */
export const SUCCESSFUL_APPEAL_OUTCOME = 'upheld';

/**
 * The states a case may be in for each step kind to be allowed. A restriction needs a
 * violation decision; the restricted party may appeal the decision or the restriction;
 * a restoration needs a resolved appeal (and, checked separately, a successful one).
 */
export const REQUIRED_STATE: Record<
  ModerationKind,
  readonly ModerationState[]
> = {
  TRIAGE: ['reported'],
  DECISION: ['triaged'],
  RESTRICTION: ['decided_violation'],
  APPEAL: ['decided_violation', 'restricted'],
  OUTCOME: ['appealed'],
  RESTORATION: ['appeal_resolved'],
};

export function isStepAllowedInState(
  kind: ModerationKind,
  state: ModerationState,
): boolean {
  return REQUIRED_STATE[kind].includes(state);
}

export interface ModerationStepRow {
  id: string;
  seq: number;
  kind: string;
  outcome: string;
  actor_id: string;
  reasons: string;
  created_at: Date;
  /** FR-009: the message versions an OUTCOME step names (absent: none). */
  named_version_ids?: string[];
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
    } else if (step.kind === 'RESTRICTION') {
      state = 'restricted';
    } else if (step.kind === 'APPEAL') {
      state = 'appealed';
    } else if (step.kind === 'OUTCOME') {
      state = 'appeal_resolved';
    } else if (step.kind === 'RESTORATION') {
      state = 'restored';
    }
  }
  return state;
}

/**
 * The reporter, the author of the reported message and anyone who was ever a
 * participant of its conversation may not act on or view a case (FR-024.b).
 */
export function isConflictedActor(
  actorId: string,
  parties: { reporterId: string; senderId: string; participant?: boolean },
): boolean {
  return (
    actorId === parties.reporterId ||
    actorId === parties.senderId ||
    parties.participant === true
  );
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

/** A triage actor of this case may never impose its restriction (FR-010). */
export function isTriageActor(
  actorId: string,
  steps: readonly Pick<ModerationStepRow, 'kind' | 'actor_id'>[],
): boolean {
  return steps.some(
    (step) => step.kind === 'TRIAGE' && step.actor_id === actorId,
  );
}

/** True when the latest appeal outcome of the case is a successful appeal (FR-009). */
export function hasSuccessfulAppeal(
  steps: readonly Pick<ModerationStepRow, 'seq' | 'kind' | 'outcome'>[],
): boolean {
  const outcomes = [...steps]
    .filter((step) => step.kind === 'OUTCOME')
    .sort((a, b) => a.seq - b.seq);
  const last = outcomes[outcomes.length - 1];
  return last?.outcome === SUCCESSFUL_APPEAL_OUTCOME;
}

/**
 * Request digest of a step. `detail` (restriction terms, remedy list) is appended only
 * when present, so the digest of a step without detail is unchanged.
 */
export function stepDigest(args: {
  reportId: string;
  kind: ModerationKind;
  outcome: string;
  reasons: string;
  detail?: unknown;
}): string {
  const parts: unknown[] = [
    args.reportId,
    args.kind,
    args.outcome,
    args.reasons,
  ];
  if (args.detail !== undefined) parts.push(args.detail);
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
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
