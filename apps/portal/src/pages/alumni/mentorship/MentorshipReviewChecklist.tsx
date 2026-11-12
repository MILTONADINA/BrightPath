// FR-005 human review checklist: conflict, suitability, disclosure, consent.
// Every item must be answered explicitly (no defaults). The labels are the
// spec microcopy ("Conflict check", "Suitability", "Disclosure", "Consent").

import {
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
} from '@mui/material';
import type { MentorshipReviewInput } from '@/lib/api/alumni-mentorship';
import { CONTROL_SX } from './mentorship-ui';

export type ChecklistKey = 'conflict' | 'suitability' | 'disclosure' | 'consent';
export type ChecklistAnswers = Partial<Pick<MentorshipReviewInput, ChecklistKey>>;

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

interface Props {
  answers: ChecklistAnswers;
  disabled: boolean;
  onChange: (next: ChecklistAnswers) => void;
}

export default function MentorshipReviewChecklist({ answers, disabled, onChange }: Props) {
  return (
    <Stack spacing={2} data-testid="mentorship-review-checklist">
      {MENTORSHIP_CHECKLIST.map((item) => {
        const labelId = `mentorship-check-${item.key}`;
        return (
          <FormControl key={item.key} component="fieldset" required disabled={disabled}>
            <FormLabel id={labelId} component="legend">
              {item.label}
            </FormLabel>
            <RadioGroup
              row
              aria-labelledby={labelId}
              name={labelId}
              value={answers[item.key] ?? ''}
              onChange={(e) => onChange({ ...answers, [item.key]: e.target.value })}
              sx={CONTROL_SX}
            >
              {[item.pass, item.fail].map((o) => (
                <FormControlLabel key={o.value} value={o.value} control={<Radio />} label={o.label} />
              ))}
            </RadioGroup>
          </FormControl>
        );
      })}
    </Stack>
  );
}
