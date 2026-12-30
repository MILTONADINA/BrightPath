import type { LateDraft } from './LatePolicyPanel';

/** Every field starts empty: there is no platform default grace interval. */
export const EMPTY_LATE_DRAFT: LateDraft = { grace: '', meaning: '', consequence: '' };

export function validateLateDraft(draft: LateDraft): Partial<Record<keyof LateDraft, string>> {
  const errors: Partial<Record<keyof LateDraft, string>> = {};
  const grace = draft.grace.trim();
  if (!grace) errors.grace = 'Enter the grace interval your policy approves';
  else if (!/^\d+$/.test(grace)) errors.grace = 'Enter whole minutes (0 or more)';
  if (!draft.meaning.trim()) errors.meaning = 'Describe what "late" means under this policy';
  else if (draft.meaning.length > 500) errors.meaning = 'Use at most 500 characters';
  if (draft.consequence.length > 1000) errors.consequence = 'Use at most 1000 characters';
  return errors;
}
