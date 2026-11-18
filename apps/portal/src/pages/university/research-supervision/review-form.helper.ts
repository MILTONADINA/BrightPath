/**
 * Pure validation for the panel review form (FR-005 / US-77.3). Mirrors the
 * backend DTO bounds; the backend remains authoritative. The portal requires a
 * reason for every decision, including approve, because FR-004 binds an
 * approval to the examined version AND a reason.
 */
import {
  RESEARCH_INTERNAL_NOTES_MAX,
  RESEARCH_REVIEW_REASON_MAX,
  RESEARCH_REVIEW_REASONS_MAX_ITEMS,
  type ResearchCreateReviewBody,
  type ResearchPanelDecision,
  type ResearchStaffFeedbackAudience,
} from '@/lib/api/university/research-supervision';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ReviewFormState {
  decision: ResearchPanelDecision | '';
  examinedVersion: number | null;
  reasonsText: string;
  audiences: ResearchStaffFeedbackAudience[];
  internalNotes: string;
  conflictIdsText: string;
}

export type ReviewFormCheck =
  | { ok: true; body: Omit<ResearchCreateReviewBody, 'intent_id'> }
  | { ok: false; problems: string[] };

export function splitReasons(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function splitIds(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((part) => part.trim())
    .filter((part) => part.length > 0);
}

export function checkReviewForm(state: ReviewFormState): ReviewFormCheck {
  const problems: string[] = [];
  const reasons = splitReasons(state.reasonsText);
  const conflictIds = splitIds(state.conflictIdsText);
  if (!state.decision) problems.push('Choose a decision.');
  if (state.examinedVersion === null) problems.push('Choose the proposal version you examined.');
  if (reasons.length === 0) problems.push('Give at least one reason.');
  if (reasons.length > RESEARCH_REVIEW_REASONS_MAX_ITEMS) problems.push(`Give at most ${RESEARCH_REVIEW_REASONS_MAX_ITEMS} reasons.`);
  if (reasons.some((reason) => reason.length > RESEARCH_REVIEW_REASON_MAX)) problems.push(`Each reason must be at most ${RESEARCH_REVIEW_REASON_MAX} characters.`);
  if (state.internalNotes.length > RESEARCH_INTERNAL_NOTES_MAX) problems.push(`Internal notes must be at most ${RESEARCH_INTERNAL_NOTES_MAX} characters.`);
  if (conflictIds.length > 50) problems.push('Declare at most 50 related people.');
  if (conflictIds.some((id) => !UUID.test(id))) problems.push('Each declared person must be a valid person id.');
  if (problems.length > 0 || !state.decision || state.examinedVersion === null) return { ok: false, problems };
  const body: Omit<ResearchCreateReviewBody, 'intent_id'> = {
    examined_version: state.examinedVersion,
    decision: state.decision,
    reasons,
    feedback_audiences: [...state.audiences].sort(),
  };
  const notes = state.internalNotes.trim();
  if (notes) body.internal_notes = notes;
  if (conflictIds.length > 0) body.declared_conflict_person_ids = [...conflictIds].sort();
  return { ok: true, body };
}
