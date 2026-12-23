import { useState, type FormEvent } from 'react';
import { Alert, Box, Button, CircularProgress, Stack, TextField } from '@mui/material';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import { reportAlumniJob } from '@/lib/api/alumni-jobs';
import { classifyAlumniJobsSaveError, type AlumniJobsError } from './jobs-errors';
import { JobsErrorAlert, JOBS_TARGET_SX } from './JobsStateView';
import { useJobsIntent } from './useJobsIntent';

/** FR-003 abuse-reportable posting: POST /alumni/jobs/:id/reports with a reason. */
export function ReportJobForm({
  postingId,
  online,
  onAbsent,
}: {
  postingId: string;
  online: boolean;
  onAbsent?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AlumniJobsError | null>(null);
  const [done, setDone] = useState(false);
  const { intentFor, renew } = useJobsIntent();

  const trimmed = reason.trim();
  const reasonOk = trimmed.length >= 3 && trimmed.length <= 1000;

  if (error?.kind === 'absent') return null;

  if (!open) {
    return (
      <Button variant="text" startIcon={<FlagOutlinedIcon />} onClick={() => setOpen(true)} sx={JOBS_TARGET_SX}>
        Report this posting
      </Button>
    );
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!reasonOk || busy || !online) return;
    const intentId = intentFor(JSON.stringify({ postingId, reason: trimmed }));
    setBusy(true);
    setError(null);
    try {
      await reportAlumniJob(postingId, trimmed, intentId);
      renew();
      setDone(true);
      setReason('');
    } catch (caught) {
      const classified = classifyAlumniJobsSaveError(caught);
      setError(classified);
      if (classified.kind === 'absent') onAbsent?.();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box component="form" noValidate onSubmit={(event) => { void submit(event); }} aria-label="Report this posting">
      <Stack spacing={1.5}>
        {done ? (
          <Alert severity="success" icon={<CheckCircleOutlineIcon />} role="status">
            Thank you. A moderator will review this posting.
          </Alert>
        ) : (
          <>
            <TextField
              label="What is wrong with this posting?"
              required
              multiline
              minRows={2}
              value={reason}
              disabled={!online || busy}
              onChange={(e) => setReason(e.target.value)}
              error={reason.length > 0 && !reasonOk}
              helperText={reason.length > 0 && !reasonOk ? 'Use 3 to 1000 characters.' : undefined}
              inputProps={{ maxLength: 1000 }}
            />
            {error ? <JobsErrorAlert error={error} /> : null}
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button type="submit" variant="outlined" disabled={!reasonOk || busy || !online} sx={JOBS_TARGET_SX}
                startIcon={busy ? <CircularProgress size={18} aria-hidden /> : <FlagOutlinedIcon />}>
                Send report
              </Button>
              <Button onClick={() => setOpen(false)} sx={JOBS_TARGET_SX}>
                Cancel
              </Button>
            </Box>
          </>
        )}
      </Stack>
    </Box>
  );
}
