import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';

/**
 * FR-002 (BP-BLUEPRINT-0735-001) / US-60.2: independent review of an emergency
 * protective measure. The reviewer decides to continue, extend or end it. A
 * review never changes the protective action, so the measure keeps the least
 * restrictive approved action it was recorded with. The measure row itself is
 * append-only; its current state is derived from the reviews (see
 * `deriveMeasureState`).
 */
export const MEASURE_REVIEW_DECISIONS = ['continue', 'extend', 'end'] as const;

export type MeasureReviewDecision = (typeof MEASURE_REVIEW_DECISIONS)[number];

/** The review columns the state derivation reads. */
export interface MeasureReviewFact {
  decision: string;
  new_review_by: Date | null;
  new_expires_at: Date | null;
  reviewed_at: Date;
}

/** The current window of a measure after its reviews. */
export interface DerivedMeasureState {
  ended: boolean;
  reviewBy: Date;
  expiresAt: Date;
  lastDecision: MeasureReviewDecision | null;
}

/**
 * Current state from the original window, the latest review and the latest
 * extend review (which may be the same row).
 * - no review: the original review-by and expiry;
 * - latest `end`: ended (it leaves the escalation list);
 * - latest `extend`: the new review-by and expiry;
 * - latest `continue`: the review obligation is met until the current expiry,
 *   so the next independent review falls due at that expiry.
 */
export function deriveMeasureState(
  original: { review_by: Date; expires_at: Date },
  latest: MeasureReviewFact | null,
  latestExtend: MeasureReviewFact | null,
): DerivedMeasureState {
  const base = {
    reviewBy: latestExtend?.new_review_by ?? original.review_by,
    expiresAt: latestExtend?.new_expires_at ?? original.expires_at,
  };
  if (!latest) {
    return {
      ended: false,
      reviewBy: original.review_by,
      expiresAt: original.expires_at,
      lastDecision: null,
    };
  }
  const decision = latest.decision as MeasureReviewDecision;
  if (decision === 'end') {
    return { ended: true, ...base, lastDecision: 'end' };
  }
  if (decision === 'continue') {
    return {
      ended: false,
      reviewBy: base.expiresAt,
      expiresAt: base.expiresAt,
      lastDecision: 'continue',
    };
  }
  return { ended: false, ...base, lastDecision: decision };
}

/**
 * The reviewer must be independent: never the measure author and never its
 * named safety authority (403 CONFLICTED). The database trigger re-checks this.
 */
export function assertIndependentReviewer(
  reviewerId: string,
  measure: { created_by: string; safety_authority_id: string },
): void {
  if (
    reviewerId === measure.created_by ||
    reviewerId === measure.safety_authority_id
  ) {
    throw new DomainException(
      ErrorCode.CONDUCT_MEASURE_REVIEW_CONFLICTED,
      'The reviewer must not be the author or safety authority of the measure',
    );
  }
}

/**
 * Admissibility of one decision against the derived state at `now`:
 * - an ended measure cannot be reviewed again (409);
 * - an expired measure may only be ended (409): extending or continuing a
 *   lapsed measure would re-impose it, which is a new measure (deny by default);
 * - extend needs `now < new_review_by < new_expires_at` (422);
 * - continue and end carry no new instants (422).
 */
export function assertReviewAdmissible(
  state: DerivedMeasureState,
  input: {
    decision: MeasureReviewDecision;
    new_review_by?: string;
    new_expires_at?: string;
  },
  now: Date,
): void {
  if (state.ended) {
    throw new DomainException(
      ErrorCode.CONDUCT_MEASURE_REVIEW_ENDED,
      'This protective measure has ended and cannot be reviewed',
    );
  }
  if (input.decision !== 'end' && now.getTime() >= state.expiresAt.getTime()) {
    throw new DomainException(
      ErrorCode.CONDUCT_MEASURE_REVIEW_EXPIRED,
      'This protective measure has expired; it can only be ended',
    );
  }
  // A null and an absent instant are the same (both optional on the wire).
  const hasWindow = input.new_review_by != null || input.new_expires_at != null;
  if (input.decision !== 'extend') {
    if (hasWindow) {
      throw new DomainException(
        ErrorCode.CONDUCT_MEASURE_REVIEW_WINDOW_INVALID,
        'Only an extension carries a new review-by and expiry',
      );
    }
    return;
  }
  const reviewBy = Date.parse(input.new_review_by ?? '');
  const expires = Date.parse(input.new_expires_at ?? '');
  if (
    Number.isNaN(reviewBy) ||
    Number.isNaN(expires) ||
    !(now.getTime() < reviewBy && reviewBy < expires)
  ) {
    throw new DomainException(
      ErrorCode.CONDUCT_MEASURE_REVIEW_WINDOW_INVALID,
      'An extension needs a future review-by that falls before its new expiry',
    );
  }
}
