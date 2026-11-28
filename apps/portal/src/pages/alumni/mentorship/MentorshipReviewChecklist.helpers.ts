import type { ChecklistAnswers, ChecklistKey } from './MentorshipReviewChecklist';

interface Option {
  value: string;
  label: string;
}

interface Item {
  key: ChecklistKey;
  label: string;
  pass: Option;
  fail: Option;
}

export const MENTORSHIP_CHECKLIST: readonly Item[] = [
  {
    key: 'conflict',
    label: 'Conflict check',
    pass: { value: 'CLEAR', label: 'No conflict found' },
    fail: { value: 'FLAGGED', label: 'Conflict flagged' },
  },
  {
    key: 'suitability',
    label: 'Suitability',
    pass: { value: 'SUITABLE', label: 'Suitable' },
    fail: { value: 'UNSUITABLE', label: 'Not suitable' },
  },
  {
    key: 'disclosure',
    label: 'Disclosure',
    pass: { value: 'COMPLETE', label: 'Disclosure complete' },
    fail: { value: 'INCOMPLETE', label: 'Disclosure incomplete' },
  },
  {
    key: 'consent',
    label: 'Consent',
    pass: { value: 'CONFIRMED', label: 'Consent confirmed' },
    fail: { value: 'MISSING', label: 'Consent missing' },
  },
];

export function unansweredChecklistItems(a: ChecklistAnswers): string[] {
  return MENTORSHIP_CHECKLIST.filter((i) => !a[i.key]).map((i) => i.label);
}

/** True only when every item is answered with its passing value. */
export function checklistAllPass(a: ChecklistAnswers): boolean {
  return MENTORSHIP_CHECKLIST.every((i) => a[i.key] === i.pass.value);
}
