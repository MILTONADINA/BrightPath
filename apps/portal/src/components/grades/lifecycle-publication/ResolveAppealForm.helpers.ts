import { type GradeAppealOutcome } from '@/lib/api/academic-publication/grade-appeals';
import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
} from '@/lib/api/academic-publication/grade-publication';
import type { ResolvePayload } from './ResolveAppealForm';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const OUTCOME_LABEL: Record<GradeAppealOutcome, string> = {
  CONFIRM: 'Confirm the published grade',
  REMAND: 'Remand for re-marking',
  CORRECT: 'Correct (appends a linked correction version)',
};

export function validateResolution(p: Omit<ResolvePayload, 'conflictDeclared'>) {
  const errors: Partial<Record<'appealId' | 'reason' | 'notice' | 'value', string>> = {};
  if (!UUID_PATTERN.test(p.appealId.trim())) errors.appealId = 'Enter a valid appeal id';
  if (!p.reason.trim()) errors.reason = 'A decision reason is required';
  else if (p.reason.length > ACADEMIC_REASON_MAX) errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (!p.nextReviewNotice.trim()) errors.notice = 'Notice of the next review path is required';
  else if (p.nextReviewNotice.length > ACADEMIC_REASON_MAX)
    errors.notice = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (p.outcome === 'CORRECT') {
    const v = (p.correctedValue ?? '').trim();
    if (!v) errors.value = 'A corrected value is required for a correction';
    else if (!ACADEMIC_DECIMAL_PATTERN.test(v)) errors.value = 'Use a plain decimal, e.g. 47 or 47.5';
  }
  return errors;
}
