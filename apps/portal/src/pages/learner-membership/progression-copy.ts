/**
 * Wording and formatting for the progression screens (FR-007; English only, OWNER-UX-001).
 *
 * Strings live here rather than inside components so they can move to the message system
 * unchanged. Every server vocabulary value has a plain label; a value this file does not
 * know is shown as the server sent it (spaced), never mapped to a guess. Outcomes describe
 * the record, never the learner.
 */
export const NO_AUTOMATIC_DECISION_NOTICE =
  'A person decides this. Scores, attendance and fees are shown for information only.';
export const UNSAVED_INPUT_NOTICE =
  'What you type is not saved until the server confirms it. If this tab or device is lost before then, it is lost.';
export const OFFLINE_NOTICE =
  'You are offline. Nothing is queued or saved on this device. Reconnect to continue.';
export const NO_DECISIONS_YET = 'No decisions yet';
export const BATCH_NO_INVOICE_NOTICE =
  'A batch does not create invoices. Fees for a new period are raised separately by finance.';
export const BATCH_APPROVED_ONLY_NOTICE =
  'Only decisions a person has already approved are listed. A batch applies them; it never decides for anyone.';
export const RELATIONSHIPS_NOT_COPIED_NOTICE =
  'Nothing is carried over from the earlier membership. Guardian, payer and pickup links must be set up again.';

/** The membership status the server uses for the one current membership. */
export const ACTIVE_MEMBERSHIP_STATUS = 'active';

const spaced = (value: string) => value.replace(/[_.-]+/g, ' ').trim();
const label = (table: Record<string, string>) => (value: string | null): string =>
  value === null ? '' : table[value] ?? spaced(value);

export const decisionKindLabel = label({ promote: 'Promote', repeat: 'Repeat', graduate: 'Graduate' });
export const decisionStatusLabel = label({
  effective: 'In effect',
  approved: 'Approved, waiting for a batch',
  pending_prerequisites: 'Waiting for required evidence',
});
export const applyModeLabel = label({
  immediate: 'Take effect now',
  batch: 'Approve now, apply later in a batch',
});
export const evidenceStateLabel = label({
  approved: 'Approved',
  unpublished: 'Not published',
  contested: 'Contested',
  missing: 'Missing',
});
export const correctionKindLabel = label({ correction: 'Correction', appeal_outcome: 'Appeal outcome' });
export const correctionOutcomeLabel = label({ upheld: 'Upheld', revoked: 'Revoked', amended: 'Amended' });
export const membershipStatusLabel = label({ active: 'Current', closed: 'Ended' });
export const closedReasonLabel = label({ withdrawn: 'Withdrawal', graduated: 'Graduation' });
export const membershipOriginLabel = label({ reentry: 'Re-entry' });
export const batchStatusLabel = label({
  interrupted: 'Interrupted. Some items have not run.',
  completed_with_failures: 'Finished. Some items need attention.',
  completed: 'Finished. Every item was applied.',
});
export const batchReasonLabel = label({
  capacity: 'The class or group is full',
  cohort_unavailable: 'The class or group is no longer available',
  conflict: 'Another change for this learner took effect first',
  no_active_membership: 'The learner has no current membership',
  decision_not_approved: 'The decision is not approved, or was already applied',
  refused: 'The server refused this item',
});

/** Outcome of one batch item in words; null means the item has not run. */
export function batchItemOutcomeLabel(outcome: string | null): string {
  if (outcome === null) return 'Not run';
  if (outcome === 'succeeded') return 'Done';
  if (outcome === 'failed') return 'Needs attention';
  return spaced(outcome);
}

export function batchSummary(counts: { succeeded: number; failed: number; not_applied: number }): string {
  return `${counts.succeeded} done, ${counts.failed} needs attention, ${counts.not_applied} not run. Nothing was applied twice.`;
}

/**
 * A school-local calendar date (`YYYY-MM-DD`) in the reader's locale. The parts are placed
 * in UTC and formatted in UTC, so the device timezone can never shift the day.
 */
export function formatSchoolDate(value: string | null, locale?: string): string {
  if (!value) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return value;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return value;
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date);
  } catch {
    return value;
  }
}

/** A recorded instant in the school timezone when known, otherwise the device timezone. */
export function formatRecordedAt(value: string | null, timeZone?: string | null, locale?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const options: Intl.DateTimeFormatOptions = { dateStyle: 'medium', timeStyle: 'short' };
  try {
    return new Intl.DateTimeFormat(locale, timeZone ? { ...options, timeZone } : options).format(date);
  } catch {
    return new Intl.DateTimeFormat(locale, options).format(date);
  }
}

/** Paths follow the transfer screens (transfer-routes.ts): one learner-membership area. */
export const PROGRESSION_ROUTES = {
  decisions: '/learner-membership/progression',
  batches: '/learner-membership/progression/batches',
  newBatch: '/learner-membership/progression/batches/new',
  batch: (batchId: string) => `/learner-membership/progression/batches/${encodeURIComponent(batchId)}`,
  learner: (learnerId: string) => `/learner-membership/progression/learners/${encodeURIComponent(learnerId)}`,
  reentry: (learnerId: string) => `/learner-membership/progression/learners/${encodeURIComponent(learnerId)}/reentry`,
} as const;
