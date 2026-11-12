import {
  protectiveStatusAt,
  type ProtectiveMeasure,
  type ProtectiveStatus,
} from './conduct-protective-measure.policy';
import type { DerivedMeasureState } from './conduct-measure-review.policy';

/** Escalation status, plus `ended` once an independent review ended it. */
export type ProtectiveMeasureViewStatus = ProtectiveStatus | 'ended';

export interface ProtectiveMeasureView {
  id: string;
  action: string;
  safety_authority_id: string;
  created_at: string;
  review_by: string;
  expires_at: string;
  status: ProtectiveMeasureViewStatus;
  /** Decision of the latest independent review, or null when none exists. */
  last_review_decision?: 'continue' | 'extend' | 'end' | null;
}

/** The persisted measure columns the service reads and maps. */
export type MeasureRow = {
  id: string;
  intent_id: string;
  request_digest: string;
  action: string;
  safety_authority_id: string;
  created_at: Date;
  review_by: Date;
  expires_at: Date;
};

/** Maps a stored row to the policy shape used by the escalation gates. */
export function toPolicyMeasure(row: MeasureRow): ProtectiveMeasure {
  return {
    id: row.id,
    action: row.action,
    safetyAuthorityId: row.safety_authority_id,
    createdAt: row.created_at.toISOString(),
    expiresAt: row.expires_at.toISOString(),
    reviewBy: row.review_by.toISOString(),
    kind: 'protective_measure',
  };
}

/** The client view of a stored measure, with its escalation status at `now`. */
export function toMeasureView(
  row: MeasureRow,
  now: Date,
): ProtectiveMeasureView {
  return {
    id: row.id,
    action: row.action,
    safety_authority_id: row.safety_authority_id,
    created_at: row.created_at.toISOString(),
    review_by: row.review_by.toISOString(),
    expires_at: row.expires_at.toISOString(),
    status: protectiveStatusAt(toPolicyMeasure(row), now),
  };
}

/**
 * FR-002 / US-60.2: the view of a measure after its independent reviews. The
 * review-by and expiry are the derived current window; an ended measure reads
 * `ended` and never escalates.
 */
export function toReviewedMeasureView(
  row: MeasureRow,
  state: DerivedMeasureState,
  now: Date,
): ProtectiveMeasureView {
  const effective: MeasureRow = {
    ...row,
    review_by: state.reviewBy,
    expires_at: state.expiresAt,
  };
  const view = toMeasureView(effective, now);
  return {
    ...view,
    status: state.ended ? 'ended' : view.status,
    last_review_decision: state.lastDecision,
  };
}
