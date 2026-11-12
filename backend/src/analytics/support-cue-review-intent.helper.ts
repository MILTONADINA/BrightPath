import { ConflictException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type {
  ReviewOutcome,
  SupportCueState,
} from './lms-analytics-recognition.helper';

/**
 * FR-005 / US-63.2: a human review is `{ intent_id, outcome, note }` (spec API
 * table). The intent makes the review idempotent at the domain layer, whether
 * or not the caller also sends an Idempotency-Key header:
 *  - the same intent with the same body (cue, outcome, note) by the same
 *    reviewer returns the first result and writes nothing;
 *  - the same intent with any other body, or by another reviewer, is refused
 *    with IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST (the code the global
 *    IdempotencyInterceptor uses for a key bound to different content).
 */

export interface SupportCueReviewInput {
  intentId: string;
  outcome: ReviewOutcome;
  /** Trimmed reviewer note; null when none. NEEDS_INFO records the request here. */
  note: string | null;
}

/** The review row written in the same transaction as the state change. */
export interface SupportCueReviewWrite {
  intentId: string;
  outcome: ReviewOutcome;
  note: string | null;
  requestDigest: string;
}

/** A stored review, as read back for an intent replay. */
export interface SupportCueReviewRecord extends SupportCueReviewWrite {
  cueId: string;
  reviewerId: string;
  toState: SupportCueState;
  createdAt: Date;
}

/** The closed state each terminal review outcome produces (FR-005). */
export const TERMINAL_FOR_OUTCOME: Record<
  ReviewOutcome,
  SupportCueState | null
> = {
  CONFIRM: 'CONFIRMED_BY_HUMAN',
  DISMISS: 'DISMISSED',
  NEEDS_INFO: null,
};

/** Normalises an optional note: blank becomes null, otherwise trimmed. */
export function normaliseReviewNote(note: string | null | undefined): string | null {
  if (note === undefined || note === null) return null;
  const trimmed = note.trim();
  return trimmed.length === 0 ? null : trimmed;
}

/** Semantic digest of the review body; the intent is the key, not an input. */
export function supportCueReviewDigest(
  cueId: string,
  outcome: ReviewOutcome,
  note: string | null,
): string {
  return createHash('sha256')
    .update(JSON.stringify({ v: 1, cueId, outcome, note }))
    .digest('hex');
}

export function toReviewWrite(
  cueId: string,
  input: SupportCueReviewInput,
): SupportCueReviewWrite {
  return {
    intentId: input.intentId,
    outcome: input.outcome,
    note: input.note,
    requestDigest: supportCueReviewDigest(cueId, input.outcome, input.note),
  };
}

/**
 * Decides an intent replay against the stored review. Returns the first result
 * for an identical request; throws for a different body or another reviewer.
 */
export function replayReviewIntent(
  prior: SupportCueReviewRecord,
  actorId: string,
  cueId: string,
  input: SupportCueReviewInput,
): { state: SupportCueState; reviewedAt: Date } {
  const digest = supportCueReviewDigest(cueId, input.outcome, input.note);
  if (
    prior.cueId !== cueId ||
    prior.reviewerId !== actorId ||
    prior.requestDigest !== digest
  ) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message:
        'This intent_id is already bound to a different support cue review.',
    });
  }
  return { state: prior.toState, reviewedAt: prior.createdAt };
}

/** True when a store error is the unique-intent race signal. */
export function isIntentRace(error: unknown): boolean {
  return error instanceof Error && error.message === 'INTENT_ALREADY_RECORDED';
}
