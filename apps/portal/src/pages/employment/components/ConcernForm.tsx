/**
 * The "Report a concern" form body (feature-16 US-16.1). A complaint and a
 * safeguarding report are distinct choices with distinct fields; there is no
 * field for names or identifiers of other people, and short text fields refuse
 * values that look like an email, phone or ID number.
 */
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import TextField from '@mui/material/TextField';
import Box from '@mui/material/Box';
import {
  COMPLAINT_CATEGORIES,
  SAFEGUARDING_URGENCIES,
  type ComplaintCategory,
  type ConcernKind,
  type SafeguardingUrgency,
} from '../employmentApi';
import { KIND_HELP } from './ConcernNotices';

export interface ConcernDraft {
  kind: ConcernKind | null;
  category: ComplaintCategory | null;
  reference: string;
  urgency: SafeguardingUrgency | null;
  summary: string;
}

export const EMPTY_DRAFT: ConcernDraft = { kind: null, category: null, reference: '', urgency: null, summary: '' };

export const REFERENCE_MAX = 80;
export const SUMMARY_MAX = 280;

const CATEGORY_LABELS: Record<ComplaintCategory, string> = {
  workplace_grievance: 'How I have been treated at work',
  conduct_concern: 'Workplace conduct I am concerned about',
};
const URGENCY_LABELS: Record<SafeguardingUrgency, string> = {
  routine: 'No one is in immediate danger',
  urgent: 'Someone may be in danger now',
};

/**
 * Email, international phone number, or an unbroken run of 7+ digits (national
 * ID, phone, staff or student numbers). Dates such as 2026-11-12 stay allowed.
 */
const IDENTIFIER_PATTERN = /[^\s@]+@[^\s@]+\.[^\s@]+|\+\d[\d\s-]{6,}\d|\d{7,}/;

export function looksLikeIdentifier(value: string): boolean {
  return IDENTIFIER_PATTERN.test(value);
}

export type FieldError = { field: string; message: string };

export function validateDraft(d: ConcernDraft): FieldError[] {
  const errors: FieldError[] = [];
  if (!d.kind) return [{ field: 'concern-kind', message: 'Choose what you want to report' }];
  if (d.kind === 'complaint') {
    if (!d.category) errors.push({ field: 'complaint-category', message: 'Choose what the complaint is about' });
    const ref = d.reference.trim();
    if (!ref) errors.push({ field: 'complaint-reference', message: 'Add a short reference you will recognise' });
    else if (looksLikeIdentifier(ref)) {
      errors.push({ field: 'complaint-reference', message: 'Remove email addresses, phone numbers or ID numbers from the reference' });
    }
  } else {
    if (!d.urgency) errors.push({ field: 'safeguarding-urgency', message: 'Say whether anyone may be in danger now' });
    const s = d.summary.trim();
    if (!s) errors.push({ field: 'safeguarding-summary', message: 'Add a short summary' });
    else if (looksLikeIdentifier(s)) {
      errors.push({ field: 'safeguarding-summary', message: 'Remove email addresses, phone numbers or ID numbers from the summary' });
    }
  }
  return errors;
}

export function ConcernForm({
  draft,
  errors,
  disabled,
  onChange,
}: {
  draft: ConcernDraft;
  errors: FieldError[];
  disabled: boolean;
  onChange: (next: ConcernDraft) => void;
}) {
  const errorFor = (field: string) => errors.find((e) => e.field === field)?.message;
  const set = (patch: Partial<ConcernDraft>) => onChange({ ...draft, ...patch });

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <FormControl error={!!errorFor('concern-kind')} disabled={disabled}>
        <FormLabel id="concern-kind-label">What do you want to report?</FormLabel>
        <RadioGroup
          id="concern-kind"
          aria-labelledby="concern-kind-label"
          value={draft.kind ?? ''}
          onChange={(e) => onChange({ ...EMPTY_DRAFT, kind: e.target.value as ConcernKind })}
        >
          {(['complaint', 'safeguarding'] as const).map((k) => (
            <FormControlLabel
              key={k}
              value={k}
              control={<Radio />}
              label={<span><strong>{KIND_HELP[k].title}.</strong> {KIND_HELP[k].body}</span>}
            />
          ))}
        </RadioGroup>
        {errorFor('concern-kind') && <FormHelperText>{errorFor('concern-kind')}</FormHelperText>}
      </FormControl>

      {draft.kind === 'complaint' && (
        <>
          <FormControl error={!!errorFor('complaint-category')} disabled={disabled}>
            <FormLabel id="complaint-category-label">What is the complaint about?</FormLabel>
            <RadioGroup
              id="complaint-category"
              aria-labelledby="complaint-category-label"
              value={draft.category ?? ''}
              onChange={(e) => set({ category: e.target.value as ComplaintCategory })}
            >
              {COMPLAINT_CATEGORIES.map((c) => (
                <FormControlLabel key={c} value={c} control={<Radio />} label={CATEGORY_LABELS[c]} />
              ))}
            </RadioGroup>
            {errorFor('complaint-category') && <FormHelperText>{errorFor('complaint-category')}</FormHelperText>}
          </FormControl>
          <TextField
            id="complaint-reference"
            label="Your reference"
            value={draft.reference}
            disabled={disabled}
            onChange={(e) => set({ reference: e.target.value.slice(0, REFERENCE_MAX) })}
            error={!!errorFor('complaint-reference')}
            helperText={
              errorFor('complaint-reference') ??
              'A short label you will recognise, such as a date and place. Do not include names, phone numbers or ID numbers of other people.'
            }
            slotProps={{ htmlInput: { maxLength: REFERENCE_MAX } }}
          />
        </>
      )}

      {draft.kind === 'safeguarding' && (
        <>
          <FormControl error={!!errorFor('safeguarding-urgency')} disabled={disabled}>
            <FormLabel id="safeguarding-urgency-label">Is anyone in danger now?</FormLabel>
            <RadioGroup
              id="safeguarding-urgency"
              aria-labelledby="safeguarding-urgency-label"
              value={draft.urgency ?? ''}
              onChange={(e) => set({ urgency: e.target.value as SafeguardingUrgency })}
            >
              {SAFEGUARDING_URGENCIES.map((u) => (
                <FormControlLabel key={u} value={u} control={<Radio />} label={URGENCY_LABELS[u]} />
              ))}
            </RadioGroup>
            {errorFor('safeguarding-urgency') && <FormHelperText>{errorFor('safeguarding-urgency')}</FormHelperText>}
          </FormControl>
          <TextField
            id="safeguarding-summary"
            label="Short summary"
            multiline
            minRows={3}
            value={draft.summary}
            disabled={disabled}
            onChange={(e) => set({ summary: e.target.value.slice(0, SUMMARY_MAX) })}
            error={!!errorFor('safeguarding-summary')}
            helperText={
              errorFor('safeguarding-summary') ??
              `What happened, in a few words (${draft.summary.length}/${SUMMARY_MAX}). Describe roles, not names, and leave out ID numbers; the safeguarding lead will ask for what they need.`
            }
            slotProps={{ htmlInput: { maxLength: SUMMARY_MAX } }}
          />
        </>
      )}
    </Box>
  );
}
