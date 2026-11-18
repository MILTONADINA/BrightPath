/**
 * Selects the record context (learner, cohort, exam version, rule version,
 * session policy) shared by every Feature 86 panel. Values are applied only
 * on submit so typing never triggers a request per keystroke.
 */
import { useEffect, useState, type FormEvent } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Grid';
import TextField from '@mui/material/TextField';
import {
  isUuid,
  type TertiaryDecisionContext,
} from './decision-context';

interface Props {
  value: TertiaryDecisionContext;
  onApply: (next: TertiaryDecisionContext) => void;
}

type Draft = Record<keyof TertiaryDecisionContext, string>;

const FIELDS: { key: keyof TertiaryDecisionContext; label: string; uuid: boolean }[] = [
  { key: 'learnerId', label: 'Learner ID', uuid: true },
  { key: 'cohortId', label: 'Cohort (offering) ID', uuid: true },
  { key: 'examRef', label: 'Exam ID', uuid: true },
  { key: 'examVersion', label: 'Exam version', uuid: false },
  { key: 'ruleId', label: 'Eligibility rule version ID', uuid: true },
  { key: 'sessionPolicyId', label: 'Session policy ID', uuid: true },
];

function toDraft(value: TertiaryDecisionContext): Draft {
  return {
    learnerId: value.learnerId,
    cohortId: value.cohortId,
    examRef: value.examRef,
    examVersion: value.examVersion === null ? '' : String(value.examVersion),
    ruleId: value.ruleId,
    sessionPolicyId: value.sessionPolicyId,
  };
}

function fieldError(key: keyof TertiaryDecisionContext, raw: string, uuid: boolean): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (uuid) return isUuid(v) ? null : 'Enter a valid ID';
  if (key === 'examVersion') {
    const n = Number(v);
    return Number.isInteger(n) && n >= 1 ? null : 'Enter a whole number of 1 or more';
  }
  return null;
}

export function DecisionContextForm({ value, onApply }: Props) {
  const [draft, setDraft] = useState<Draft>(() => toDraft(value));
  useEffect(() => setDraft(toDraft(value)), [value]);

  const errors = FIELDS.map((f) => fieldError(f.key, draft[f.key], f.uuid));
  const invalid = errors.some(Boolean);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (invalid) return;
    onApply({
      learnerId: draft.learnerId.trim(),
      cohortId: draft.cohortId.trim(),
      examRef: draft.examRef.trim(),
      examVersion: draft.examVersion.trim() ? Number(draft.examVersion.trim()) : null,
      ruleId: draft.ruleId.trim(),
      sessionPolicyId: draft.sessionPolicyId.trim(),
    });
  };

  return (
    <Box component="form" onSubmit={submit} aria-label="Record context" noValidate sx={{ mb: 2 }}>
      <Grid container spacing={1.5}>
        {FIELDS.map((f, i) => (
          <Grid key={f.key} size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              label={f.label}
              value={draft[f.key]}
              onChange={(e) => setDraft((d) => ({ ...d, [f.key]: e.target.value }))}
              error={Boolean(errors[i])}
              helperText={errors[i] ?? ' '}
              inputProps={f.key === 'examVersion' ? { inputMode: 'numeric' } : undefined}
            />
          </Grid>
        ))}
      </Grid>
      <Button type="submit" variant="contained" disabled={invalid} sx={{ minHeight: 44 }}>
        Show records
      </Button>
    </Box>
  );
}
