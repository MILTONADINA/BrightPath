/**
 * Pure helpers for the US-86.1 eligibility decision form: draft validation,
 * request building and the plain-language notice preview. The backend stays
 * authoritative; these checks only give earlier feedback.
 */
import type {
  TertiaryDecisionKind,
  TertiaryEligibilityDecision,
  TertiaryEligibilityState,
  TertiaryProjection,
  TertiaryRecordDecisionInput,
} from '@/lib/api/tertiary-attendance-decisions-api';
import type { TertiaryDecisionContext } from './decision-context';
import { ELIGIBILITY_STATE_DISPLAY } from './EligibilityStateChip.helpers';

export interface EligibilityDraft {
  kind: TertiaryDecisionKind;
  state: TertiaryEligibilityState | '';
  reason: string;
  noticeReference: string;
  appealWindowEnds: string; // datetime-local value
  overrideExpires: string; // datetime-local value
}

export const EMPTY_ELIGIBILITY_DRAFT: EligibilityDraft = {
  kind: 'DECISION',
  state: '',
  reason: '',
  noticeReference: '',
  appealWindowEnds: '',
  overrideExpires: '',
};

export const REASON_MAX = 2000;
export const NOTICE_REFERENCE_MAX = 200;

export type EligibilityDraftErrors = Partial<Record<keyof EligibilityDraft, string>>;

function toIso(local: string): string | null {
  if (!local.trim()) return null;
  const date = new Date(local);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

/** Kinds allowed for the chain position: a first version is always DECISION. */
export function allowedKinds(current: TertiaryEligibilityDecision | null): TertiaryDecisionKind[] {
  return current ? ['OVERRIDE', 'CORRECTION'] : ['DECISION'];
}

export function validateEligibilityDraft(
  draft: EligibilityDraft,
  current: TertiaryEligibilityDecision | null,
  now: Date = new Date(),
): EligibilityDraftErrors {
  const errors: EligibilityDraftErrors = {};
  if (!allowedKinds(current).includes(draft.kind)) {
    errors.kind = current
      ? 'A decision already exists. Record an override or a correction linked to it.'
      : 'The first version must be a decision.';
  }
  if (!draft.state) errors.state = 'Choose the decision state';
  if (!draft.reason.trim()) errors.reason = 'A reason is required';
  else if (draft.reason.length > REASON_MAX) errors.reason = `Use at most ${REASON_MAX} characters`;
  if (draft.noticeReference.length > NOTICE_REFERENCE_MAX) {
    errors.noticeReference = `Use at most ${NOTICE_REFERENCE_MAX} characters`;
  }
  if (draft.appealWindowEnds && !toIso(draft.appealWindowEnds)) {
    errors.appealWindowEnds = 'Enter a valid date and time';
  }
  if (draft.kind === 'OVERRIDE') {
    const iso = toIso(draft.overrideExpires);
    if (!iso) errors.overrideExpires = 'An override needs an expiry date and time';
    else if (new Date(iso).getTime() <= now.getTime()) {
      errors.overrideExpires = 'The expiry must be in the future';
    }
    if (!current) errors.kind = 'An override must link to the decision it supersedes';
  }
  return errors;
}

/** Builds the POST body. Returns null when the context is incomplete. */
export function buildDecisionInput(
  draft: EligibilityDraft,
  context: TertiaryDecisionContext,
  projection: TertiaryProjection | undefined,
  current: TertiaryEligibilityDecision | null,
): TertiaryRecordDecisionInput | null {
  if (!projection || !draft.state || context.examVersion === null) return null;
  if (!context.learnerId || !context.cohortId || !context.examRef || !context.ruleId) return null;
  const appeal = toIso(draft.appealWindowEnds);
  const expires = draft.kind === 'OVERRIDE' ? toIso(draft.overrideExpires) : null;
  return {
    learner_id: context.learnerId,
    cohort_id: context.cohortId,
    exam_ref: context.examRef,
    exam_version: context.examVersion,
    rule_id: context.ruleId,
    projection_version: projection.projection_version,
    base_version: current ? current.version_no : 0,
    state: draft.state,
    kind: draft.kind,
    reason: draft.reason.trim(),
    ...(draft.noticeReference.trim() ? { notice_reference: draft.noticeReference.trim() } : {}),
    ...(appeal ? { appeal_window_ends: appeal } : {}),
    ...(expires ? { override_expires: expires } : {}),
    ...(current ? { supersedes_id: current.id } : {}),
  };
}

/** Plain-language (about grade 8) preview of the notice a learner would get. */
export function noticePreviewText(draft: EligibilityDraft): string {
  if (!draft.state) return 'Choose a decision state to preview the notice.';
  const label = ELIGIBILITY_STATE_DISPLAY[draft.state].label.toLowerCase();
  const parts = [
    `Your exam registration status for attendance is: ${label}.`,
    draft.reason.trim() ? `Reason: ${draft.reason.trim()}` : 'Reason: (not entered yet)',
  ];
  const appeal = toIso(draft.appealWindowEnds);
  parts.push(
    appeal
      ? `You can appeal this decision until ${new Date(appeal).toLocaleString()}.`
      : 'You can appeal this decision. Your institution will tell you the deadline.',
  );
  if (draft.kind === 'OVERRIDE') {
    const expires = toIso(draft.overrideExpires);
    parts.push(
      expires
        ? `This override ends on ${new Date(expires).toLocaleString()}.`
        : 'This override needs an end date.',
    );
  }
  if (draft.noticeReference.trim()) parts.push(`Reference: ${draft.noticeReference.trim()}`);
  return parts.join(' ');
}

/** Latest version in a history page (the chain head), or null. */
export function chainHead(rows: TertiaryEligibilityDecision[]): TertiaryEligibilityDecision | null {
  return rows.reduce<TertiaryEligibilityDecision | null>(
    (head, row) => (!head || row.version_no > head.version_no ? row : head),
    null,
  );
}
