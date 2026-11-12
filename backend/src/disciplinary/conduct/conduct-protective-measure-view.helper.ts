import {
  protectiveStatusAt,
  type ProtectiveMeasure,
  type ProtectiveStatus,
} from './conduct-protective-measure.policy';

export interface ProtectiveMeasureView {
  id: string;
  action: string;
  safety_authority_id: string;
  created_at: string;
  review_by: string;
  expires_at: string;
  status: ProtectiveStatus;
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
