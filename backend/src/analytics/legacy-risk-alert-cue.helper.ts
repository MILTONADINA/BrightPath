import { LEGACY_CUE_LIMITS, legacyReasonCode } from './legacy-risk-cue.helper';

/**
 * Feature 63 FR-007: "alerts become review-required cues". A legacy
 * `risk_alerts` row is projected as a review-required cue: no severity, no
 * risk score and no risk level reach the response. The legacy acknowledge /
 * resolve flags map onto the cue review states, and nothing maps to
 * CONFIRMED_BY_HUMAN: a legacy flag is not a recorded human confirmation of a
 * cue, so only a human review of a real support cue (FR-005) can confirm.
 */

export type RiskAlertCueState = 'SUGGESTED' | 'UNDER_REVIEW' | 'DISMISSED';

export interface RiskAlertCueRow {
  alertId: string;
  studentId: string;
  state: RiskAlertCueState;
  reasonCodes: string[];
  limits: string;
  reviewRequired: true;
  createdAt: string | null;
}

/** Legacy columns the projection reads (severity and title are never read). */
export interface LegacyRiskAlertRecord {
  id: string;
  student_id: string;
  alert_type: string;
  is_acknowledged: boolean | null;
  is_resolved: boolean | null;
  created_at: Date | null;
}

/** resolved or dismissed -> DISMISSED, acknowledged -> UNDER_REVIEW, else SUGGESTED. */
export function riskAlertCueState(record: {
  is_acknowledged: boolean | null;
  is_resolved: boolean | null;
}): RiskAlertCueState {
  if (record.is_resolved) return 'DISMISSED';
  if (record.is_acknowledged) return 'UNDER_REVIEW';
  return 'SUGGESTED';
}

/** The legacy status filter value that selects one cue state (query `state`). */
export const RISK_ALERT_STATUS_FOR_STATE: Record<RiskAlertCueState, string> = {
  SUGGESTED: 'new',
  UNDER_REVIEW: 'acknowledged',
  DISMISSED: 'resolved',
};

export function toRiskAlertCueRow(
  record: LegacyRiskAlertRecord,
): RiskAlertCueRow {
  return {
    alertId: record.id,
    studentId: record.student_id,
    state: riskAlertCueState(record),
    reasonCodes: [legacyReasonCode(record.alert_type ?? '')],
    limits: LEGACY_CUE_LIMITS,
    reviewRequired: true,
    createdAt: record.created_at ? record.created_at.toISOString() : null,
  };
}
