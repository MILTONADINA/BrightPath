/**
 * US-64.4 lateness vocabulary. Text plus icon for every state (WCAG 2.2 AA). The wording
 * describes FACTS only: no label anywhere in this folder says penalty, deduction,
 * misconduct, cheating or similar, because no approved effective-dated policy exists
 * (FR-012, LB-07-VALUES late/missing treatment 'none').
 */
import type { JourneyReviewOutcome } from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import { REASON_CODE_PATTERN } from '@/hooks/queries/useLmsAssignmentJourneyLateness';
import type { JourneyLabel } from '../journeyLabels';

export const REVIEW_STATE_LABELS: Record<string, JourneyLabel> = {
  NONE: { label: 'No review needed', tone: 'default', icon: 'check', description: 'This fact does not need a staff review.' },
  OPEN: { label: 'Review open', tone: 'warning', icon: 'pending', description: 'A staff member needs to record a review outcome for this fact.' },
  REVIEWED: { label: 'Reviewed', tone: 'success', icon: 'done', description: 'A staff member recorded a review outcome. The earlier fact is kept.' },
};

export interface ReviewOutcomeOption {
  value: JourneyReviewOutcome;
  label: string;
  description: string;
}

/** The four typed outcomes the backend accepts (LMS_JOURNEY_REVIEW_OUTCOMES), fact wording only. */
export const REVIEW_OUTCOME_OPTIONS: readonly ReviewOutcomeOption[] = [
  { value: 'ACCEPT', label: 'Accept as received', description: 'Record that the work is accepted. The mark is not changed.' },
  {
    value: 'ACCEPT_WITH_EXTENSION',
    label: 'Accept under an extension',
    description: 'Record that the work is accepted because an extension or accommodation applies. The mark is not changed.',
  },
  {
    value: 'APPLY_POLICY',
    label: 'Apply the school assessment policy',
    description: 'Only possible when your school has an approved, effective assessment policy. The server checks this.',
  },
  { value: 'REFER', label: 'Refer for further review', description: 'Pass this fact to another reviewer. Nothing else changes.' },
];

export function reviewOutcomeLabel(value: string | null | undefined): string {
  if (!value) return 'No outcome recorded';
  return REVIEW_OUTCOME_OPTIONS.find((o) => o.value === value)?.label ?? 'Unrecognised outcome';
}

export type ReasonCheck = { ok: true; code: string } | { ok: false; message: string };

/**
 * The school's reason-code catalogue is not defined by the spec (open question), so the
 * portal accepts any code in the backend's exact shape and lets the server decide.
 */
export function checkReasonCode(raw: string): ReasonCheck {
  const code = raw.trim().toUpperCase();
  if (!code) return { ok: false, message: 'Enter a reason code.' };
  if (!REASON_CODE_PATTERN.test(code)) {
    return { ok: false, message: 'Use 2 to 64 capital letters, digits or underscores, starting with a letter, as your school defines them.' };
  }
  return { ok: true, code };
}
