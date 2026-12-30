import { useState, type FormEvent } from 'react';
import {
  Box,
  Button,
  CircularProgress,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  TextField,
} from '@mui/material';
import {
  ALUMNI_JOB_MODERATION_DECISIONS,
  moderateAlumniJob,
  type AlumniJobModerationDecision,
  type AlumniJobModerationResult,
} from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsSaveError, type AlumniJobsError } from './jobs-errors';
import { JobsErrorAlert, JOBS_TARGET_SX } from './JobsStateView';
import { useJobsIntent } from './useJobsIntent';

/**
 * FR-001 moderation decision with a reason under CAS (`expected_version`).
 * The poster cannot moderate their own posting: the server answers
 * ALUMNI.JOB.SELF_MODERATION (403) and the form shows that code. A stale
 * version answers ALUMNI.JOB.VERSION_CONFLICT (409) and the parent shows the
 * conflict state. Approval re-validates the destination on the server.
 */

const DECISION_LABEL: Record<AlumniJobModerationDecision, string> = {
  APPROVED: 'Approve: show to the chosen audience',
  REJECTED: 'Reject: do not publish',
  WITHDRAWN: 'Withdraw: remove from view',
};

interface Props {
  postingId: string;
  postingTitle: string;
  expectedVersion: number;
  online: boolean;
  onDecided: (result: AlumniJobModerationResult) => void;
  onError: (error: AlumniJobsError) => void;
}

export function ModerationDecisionForm({
  postingId,
  postingTitle,
  expectedVersion,
  online,
  onDecided,
  onError,
}: Props) {
  const [decision, setDecision] = useState<AlumniJobModerationDecision | ''>('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AlumniJobsError | null>(null);
  const { intentFor, renew } = useJobsIntent();

  const trimmed = reason.trim();
  const reasonOk = trimmed.length >= 3 && trimmed.length <= 1000;
  const canSubmit = online && !busy && decision !== '' && reasonOk;
  const groupId = `alumni-job-decision-${postingId}`;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    const input = { decision, reason: trimmed, expected_version: expectedVersion };
    const intentId = intentFor(JSON.stringify({ postingId, ...input }));
    setBusy(true);
    setError(null);
    try {
      const result = await moderateAlumniJob(postingId, input, intentId);
      renew();
      setDecision('');
      setReason('');
      onDecided(result);
    } catch (caught) {
      const classified = classifyAlumniJobsSaveError(caught);
      setError(classified);
      onError(classified);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-label={`Moderation decision for ${postingTitle}`}>
      <Stack spacing={1.5}>
        <FormControl disabled={!online || busy}>
          <FormLabel id={groupId}>Decision</FormLabel>
          <RadioGroup
            aria-labelledby={groupId}
            value={decision}
            onChange={(e) => setDecision(e.target.value as AlumniJobModerationDecision)}
          >
            {ALUMNI_JOB_MODERATION_DECISIONS.map((value) => (
              <FormControlLabel
                key={value}
                value={value}
                control={<Radio />}
                label={DECISION_LABEL[value]}
                sx={{ minHeight: 48 }}
              />
            ))}
          </RadioGroup>
        </FormControl>
        <TextField
          label="Reason for the decision"
          required
          multiline
          minRows={2}
          value={reason}
          disabled={!online || busy}
          onChange={(e) => setReason(e.target.value)}
          error={reason.length > 0 && !reasonOk}
          helperText={reason.length > 0 && !reasonOk ? 'Use 3 to 1000 characters.' : 'Recorded with the decision.'}
          inputProps={{ maxLength: 1000 }}
        />
        {error && error.kind !== 'conflict' ? <JobsErrorAlert error={error} /> : null}
        <Box>
          <Button
            type="submit"
            variant="contained"
            disabled={!canSubmit}
            sx={JOBS_TARGET_SX}
            startIcon={busy ? <CircularProgress size={18} aria-hidden /> : undefined}
          >
            {busy ? 'Recording decision' : 'Record decision'}
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}
