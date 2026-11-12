/**
 * Plain-language copy for the conduct workspace (feature 60, UX Content).
 * Kept in one file so a school reviewer can check reading level in one place.
 */
import type {
  ConductPartition,
  ProtectiveMeasureStatus,
} from '@/lib/api/disciplinary/conduct';

export const PARTITION_PURPOSE: Record<ConductPartition, string> = {
  allegation: 'allegation',
  witness: 'witness',
  protected_evidence: 'protected evidence',
  safeguarding: 'safeguarding',
  appeal: 'appeal',
  outcome: 'outcome',
};

export function lockedPartitionText(partition: ConductPartition): string {
  return `You do not have access to ${PARTITION_PURPOSE[partition]} information for this case.`;
}

export const COPY = {
  listTitle: 'Conduct cases',
  listIntro:
    'Cases you are allowed to see. Parts of a case you have no access to are shown as locked.',
  empty: 'No cases',
  denied: 'You do not have access to this part of the case',
  error: 'This could not be loaded. Nothing was changed.',
  retry: 'Try again',
  offline:
    'You are offline. This page shows nothing new and saves nothing until you reconnect.',
  disabled: 'This part of the conduct workspace is not turned on for your school.',
  allegationLabel: 'Allegation - not a finding',
  loadMore: 'Load more cases',
  openCase: 'Open case',
  protectiveTitle: 'Protective measures',
  protectiveNote:
    'A protective measure keeps people safe while the case is open. It is not a sanction.',
  noMeasures: 'No protective measures are recorded for this case.',
  executionUnavailable:
    'Execution records are not shown in this release. An outcome is carried out only by a separately authorised person.',
  hearingTitle: 'Hearing',
  noHearings: 'No hearing is scheduled for this case.',
  openHearing: 'Open hearing checklist',
  noFacts: 'Nothing has been recorded here yet.',
  finalize: 'Finalize hearing',
  finalizeReady:
    'All fair-process conditions are recorded. The hearing can be finalized.',
  finalizeFinal: 'This hearing is already final. It cannot be finalized again.',
  finalizeUnknown:
    'This hearing cannot be finalized: the fair-process status could not be confirmed.',
  receiptRecorded: 'Receipt recorded.',
  finalized: 'Hearing finalized.',
} as const;

/** "Finalize blocked" reasons, one per missing fair-process condition. */
export const FINALIZE_BLOCKED = {
  notice:
    'This hearing cannot be finalized: accessible notice has not been recorded yet.',
  response:
    'This hearing cannot be finalized: the learner has not been recorded as present, or as absent after accessible notice. Absence is never taken as a waiver.',
  advocate:
    'This hearing cannot be finalized: an authorised advocate has not been recorded as present, and no approved exception is recorded.',
  accommodation:
    'This hearing cannot be finalized: a required accommodation has not been provided yet.',
  allegations:
    'This hearing cannot be finalized: every allegation needs its own reasoned decision first.',
} as const;

/** Backend gate codes (ConductGateCode) mapped to plain sentences. */
export const GATE_CODE_TEXT: Record<string, string> = {
  NOTICE_MISSING: FINALIZE_BLOCKED.notice,
  ADVOCATE_UNAVAILABLE: FINALIZE_BLOCKED.advocate,
  ACCOMMODATION_MISSING: FINALIZE_BLOCKED.accommodation,
  REASONS_MISSING: FINALIZE_BLOCKED.allegations,
  PANEL_CONFLICT:
    'This hearing cannot be finalized: every panel member must be current and free of any conflict.',
  POLICY_MISSING:
    'This hearing cannot be finalized: the school conduct policy needed for this decision is missing.',
  POLICY_EXPIRED:
    'This hearing cannot be finalized: the school conduct policy needed for this decision has expired.',
  'CONDUCT.MEASURE_REVIEW.CONFLICTED':
    'You cannot review this measure: you recorded it or are its safety authority. Another authorised person must review it.',
  'CONDUCT.MEASURE_REVIEW.ENDED': 'This measure has already ended. Nothing was changed.',
  'CONDUCT.MEASURE_REVIEW.EXPIRED':
    'This measure has expired. It can only be ended; a new measure must be recorded separately.',
  'CONDUCT.MEASURE_REVIEW.WINDOW_INVALID':
    'An extension needs a next review time in the future that falls before the new end time.',
  CONFLICT_UNDECLARED:
    'No current conflict-of-interest check is recorded for you on this case. It must be recorded first.',
  CONFLICT_DECLARED: 'A conflict of interest is declared for this case and role, so this action is not allowed.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This request was already sent with different details. Close this window and start again.',
  RECEIPT_INVALID:
    'This receipt was not recorded: a notice needs its delivery day, and only presence or absence names a person.',
};

export const PROTECTIVE_STATUS_TEXT: Record<ProtectiveMeasureStatus, string> = {
  active: 'Active',
  review_overdue: 'Independent review overdue - escalated',
  expired: 'Expired - escalated for independent review',
  ended: 'Ended after independent review',
};

export const RECEIPT_KIND_TEXT: Record<string, string> = {
  notice_delivered: 'Notice delivered',
  accommodation_required: 'Accommodation required',
  accommodation_provided: 'Accommodation provided',
  participant_present: 'Present at hearing',
  absence_recorded: 'Absence recorded',
};

export const PARTY_ROLE_TEXT: Record<string, string> = {
  learner: 'Learner',
  advocate: 'Advocate',
  guardian: 'Guardian',
};

/** Short, non-identifying case reference for display. */
export function caseReference(incidentId: string): string {
  return `Case ${incidentId.slice(0, 8).toUpperCase()}`;
}

/** "in 2 days 3 hours" / "overdue by 4 hours" (plain language, no colour needed). */
export function describeCountdown(targetIso: string, nowMs: number): string {
  const diff = Date.parse(targetIso) - nowMs;
  if (Number.isNaN(diff)) return 'review time unknown';
  const abs = Math.abs(diff);
  const days = Math.floor(abs / 86_400_000);
  const hours = Math.floor((abs % 86_400_000) / 3_600_000);
  const minutes = Math.floor((abs % 3_600_000) / 60_000);
  const parts: string[] = [];
  if (days > 0) parts.push(`${days} day${days === 1 ? '' : 's'}`);
  if (hours > 0) parts.push(`${hours} hour${hours === 1 ? '' : 's'}`);
  if (days === 0 && minutes > 0) {
    parts.push(`${minutes} minute${minutes === 1 ? '' : 's'}`);
  }
  const span = parts.length > 0 ? parts.join(' ') : 'less than a minute';
  return diff >= 0 ? `in ${span}` : `overdue by ${span}`;
}
