/**
 * FR-010: a human correction is a new linked version. The original
 * observation ids are carried unchanged; only the approved minutes and the
 * reason are entered by the approver.
 */
import { useEffect, useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type {
  WorkLeaveCorrectionEntryInput,
  WorkLeaveTimesheetEntry,
} from '@/lib/api/work-leave/timesheets';

interface TimesheetCorrectionDialogProps {
  open: boolean;
  entries: WorkLeaveTimesheetEntry[];
  baseVersion: number;
  submitting: boolean;
  onCancel: () => void;
  onSubmit: (entries: WorkLeaveCorrectionEntryInput[], reason: string) => void;
}

const MAX_MINUTES = 1440;

export default function TimesheetCorrectionDialog({
  open,
  entries,
  baseVersion,
  submitting,
  onCancel,
  onSubmit,
}: TimesheetCorrectionDialogProps) {
  const [minutes, setMinutes] = useState<string[]>([]);
  const [reason, setReason] = useState('');

  useEffect(() => {
    if (open) {
      setMinutes(entries.map((e) => String(e.minutes)));
      setReason('');
    }
  }, [open, entries]);

  const parsed = minutes.map((m) => Number(m));
  const minutesValid = parsed.every((m, i) => minutes[i] !== '' && Number.isInteger(m) && m >= 0 && m <= MAX_MINUTES);
  const reasonValid = reason.trim().length > 0 && reason.length <= 500;
  const canSubmit = entries.length > 0 && entries.length <= 31 && minutesValid && reasonValid && !submitting;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit(
      entries.map((e, i) => ({
        work_date: e.work_date,
        minutes: parsed[i],
        observation_ids: e.observation_ids,
        leave_request_id: e.leave_request_id ?? undefined,
      })),
      reason,
    );
  };

  return (
    <Dialog open={open} onClose={submitting ? undefined : onCancel} aria-labelledby="timesheet-correction-title" fullWidth maxWidth="sm">
      <DialogTitle id="timesheet-correction-title">Correct timesheet (creates version {baseVersion + 1})</DialogTitle>
      <DialogContent>
        <DialogContentText sx={{ mb: 2 }}>
          The correction is saved as a new version linked to version {baseVersion}. The original
          observations stay attached and unchanged.
        </DialogContentText>
        <Stack spacing={2}>
          {entries.map((entry, i) => (
            <TextField
              key={entry.id ?? `${entry.work_date}-${i}`}
              label={`Approved minutes for ${entry.work_date}`}
              type="number"
              value={minutes[i] ?? ''}
              onChange={(ev) => setMinutes((prev) => prev.map((v, j) => (j === i ? ev.target.value : v)))}
              slotProps={{ htmlInput: { min: 0, max: MAX_MINUTES, step: 1, inputMode: 'numeric' } }}
              error={minutes[i] !== undefined && !(Number.isInteger(parsed[i]) && parsed[i] >= 0 && parsed[i] <= MAX_MINUTES)}
              helperText={`0 to ${MAX_MINUTES} minutes`}
              disabled={submitting}
            />
          ))}
          <TextField
            label="Reason for correction"
            required
            multiline
            minRows={2}
            value={reason}
            onChange={(ev) => setReason(ev.target.value)}
            slotProps={{ htmlInput: { maxLength: 500 } }}
            helperText={`${reason.length}/500`}
            disabled={submitting}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={submitting} sx={{ minHeight: 48 }}>
          Cancel
        </Button>
        <Button variant="contained" onClick={submit} disabled={!canSubmit} sx={{ minHeight: 48 }}>
          Save correction
        </Button>
      </DialogActions>
    </Dialog>
  );
}
