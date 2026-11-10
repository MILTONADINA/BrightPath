import type { IndicatorValue } from './participation-indicator.helper';
import {
  SupportCueDraft,
  buildSupportCueDraft,
} from './lms-analytics-recognition.helper';

/**
 * Feature 63 US-63.2 / FR-005 / FR-006: a support cue is generated only from
 * an indicator value whose activity trace is incomplete. A learner with no data
 * in the window (NO_DATA) gets no cue, and a complete value gets no cue. The
 * draft always starts SUGGESTED through buildSupportCueDraft; this helper never
 * sets an at-risk, decision or notification field.
 */

export const INCOMPLETE_ACTIVITY_LIMITS =
  'Activity for this window is incomplete: the listed sources were missing or stale. This is a prompt for human review, not a finding about the learner.';

/** Reason code naming one missing or stale source, e.g. MISSING_FORUM_POSTS_SOURCE. */
export function incompleteSourceReasonCode(
  source: string,
  kind: 'MISSING' | 'STALE',
): string {
  return `${kind}_${source.toUpperCase()}_SOURCE`;
}

/**
 * Returns a SUGGESTED cue draft for a PARTIAL value, or null when there is
 * nothing to review (COMPLETE, or NO_DATA: no activity is never a cue).
 */
export function draftSupportCueFromIndicator(
  value: Pick<IndicatorValue, 'status' | 'completeness'>,
): SupportCueDraft | null {
  if (value.status !== 'PARTIAL') return null;
  const { present, missing, stale } = value.completeness;
  const reasonCodes = [
    ...missing.map((s) => incompleteSourceReasonCode(s, 'MISSING')),
    ...stale.map((s) => incompleteSourceReasonCode(s, 'STALE')),
  ];
  return buildSupportCueDraft({
    reasonCodes,
    sources: present,
    missingSources: [...missing, ...stale],
    limits: INCOMPLETE_ACTIVITY_LIMITS,
  });
}
