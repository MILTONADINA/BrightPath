/**
 * Supervision check-in form (FR-008). The assigned supervisor records a minimal
 * summary; the backend applies the programme's approved frequency (no default)
 * and minimum audience, and returns the next due date. A missing programme rule
 * or missing supervisor relationship is shown as pending/denied in words.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  recordResearchProgress,
  RESEARCH_PROGRESS_SUMMARY_MAX,
  type ResearchProgressAudience,
  type ResearchProgressRecordView,
} from '@/lib/api/university/research-supervision';
import { parseResearchError, type ResearchApiError } from './research-error.helper';
import { ResearchErrorAlert, ResearchPendingAuthority } from './ResearchStates';
import { useResearchIntent } from './use-research-intent.helper';

const AUDIENCE_WORDS: Record<ResearchProgressAudience, string> = {
  student_self: 'the student',
  supervisor_assigned: 'the assigned supervisor',
};

export function formatSchoolDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
}

export interface ProgressCheckInFormProps {
  projectId: string;
  online: boolean;
  onRecorded?: (record: ResearchProgressRecordView) => void;
}

export function ProgressCheckInForm({ projectId, online, onRecorded }: ProgressCheckInFormProps) {
  const [summary, setSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<ResearchApiError | null>(null);
  const [record, setRecord] = useState<ResearchProgressRecordView | null>(null);
  const { intentFor, settle } = useResearchIntent();
  const trimmed = summary.trim();
  const canSubmit = online && !submitting && trimmed.length > 0 && trimmed.length <= RESEARCH_PROGRESS_SUMMARY_MAX;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const view = await recordResearchProgress(projectId, { intent_id: intentFor(trimmed), summary: trimmed });
      settle();
      setRecord(view);
      setSummary('');
      onRecorded?.(view);
    } catch (caught) {
      setError(parseResearchError(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Box component="form" aria-label="Progress check-in" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
      <Stack spacing={2}>
        <Typography variant="body2" color="text.secondary">
          The check-in interval comes from the programme's approved rule. Do not include participant research data.
        </Typography>
        <TextField
          label="Progress summary"
          required
          multiline
          minRows={3}
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          inputProps={{ maxLength: RESEARCH_PROGRESS_SUMMARY_MAX }}
          helperText={`${trimmed.length}/${RESEARCH_PROGRESS_SUMMARY_MAX}`}
        />
        {error && error.code === 'RESEARCH.RULE.NOT_CONFIGURED' && error.pendingDecision ? (
          <ResearchPendingAuthority error={error} />
        ) : error ? (
          <ResearchErrorAlert error={error} title="The check-in was not recorded" />
        ) : null}
        {record ? (
          <Alert severity="success" role="status">
            Check-in recorded under progress rule version {record.rule_version} (every {record.frequency_days} days). Next check-in due{' '}
            {formatSchoolDate(record.next_due_at)}. Visible to {record.audience.map((item) => AUDIENCE_WORDS[item] ?? item).join(' and ')}.
          </Alert>
        ) : null}
        <Box>
          <Button type="submit" variant="contained" disabled={!canSubmit}>
            {submitting ? 'Recording…' : 'Record check-in'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
