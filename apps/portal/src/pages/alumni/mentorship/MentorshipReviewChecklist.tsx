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
import { CONTROL_SX } from './mentorship-ui.helpers';
import { MENTORSHIP_CHECKLIST } from './MentorshipReviewChecklist.helpers';

export type ChecklistKey = 'conflict' | 'suitability' | 'disclosure' | 'consent';
export type ChecklistAnswers = Partial<Pick<MentorshipReviewInput, ChecklistKey>>;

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
