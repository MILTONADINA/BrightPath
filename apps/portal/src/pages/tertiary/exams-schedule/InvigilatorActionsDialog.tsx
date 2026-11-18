/**
 * Lifecycle actions for one invigilator assignment (US-87.5). Only the
 * transitions the lifecycle allows from the current state are offered; each
 * carries the base version read and a reason. The backend re-checks staff
 * authority and the acknowledgment policy, and history is never overwritten.
 */
import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  allowedTransitions,
  isReplaceable,
  recordAcknowledgment,
  replaceInvigilator,
  toScheduleApiError,
  transitionInvigilator,
  type InvigilatorRow,
  type InvigilatorTransitionTarget,
} from '@/lib/api/tertiary-exams-schedule';
import { ErrorPanel, StaleReferenceHint } from './shared/ScheduleStates';
import { useIntentMutation } from './shared/useIntentMutation';
import { useOnline } from './shared/useOnline';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Action = InvigilatorTransitionTarget | 'replace' | 'acknowledge';

interface Props {
  row: InvigilatorRow | null;
  listKey: readonly unknown[];
  onClose: () => void;
  onAcknowledged: (row: InvigilatorRow) => void;
}

export function InvigilatorActionsDialog({ row, listKey, onClose, onAcknowledged }: Props) {
  const online = useOnline();
  const [action, setAction] = useState<Action | ''>('');
  const [reason, setReason] = useState('');
  const [replacement, setReplacement] = useState('');
  const run = useIntentMutation(
    async (vars: { row: InvigilatorRow; action: Action }, intentId: string) => {
      const base = { expected_version: vars.row.lifecycle_version, reason: reason.trim() };
      if (vars.action === 'replace')
        return replaceInvigilator(vars.row.id, { ...base, replacement_staff_id: replacement.trim() }, intentId);
      if (vars.action === 'acknowledge') {
        if (!vars.row.tertiary_exam_timetable_id || !vars.row.staff_id)
          throw new Error('This assignment has no slot or staff member to acknowledge.');
        return recordAcknowledgment(vars.row.tertiary_exam_timetable_id, vars.row.staff_id, intentId);
      }
      return transitionInvigilator(vars.row.id, { ...base, to_status: vars.action }, intentId);
    },
    [listKey as unknown[]],
  );
  const { startNewIntent } = run;
  const rowId = row?.id ?? null;

  useEffect(() => {
    if (rowId) {
      startNewIntent();
      setAction('');
      setReason('');
      setReplacement('');
    }
  }, [rowId, startNewIntent]);

  if (!row) return null;
  const targets = allowedTransitions(row.lifecycle_status);
  const needsReason = action !== 'acknowledge';
  const valid =
    action !== '' &&
    (!needsReason || reason.trim().length > 0) &&
    (action !== 'replace' || UUID.test(replacement.trim()));
  const conflict = run.error && toScheduleApiError(run.error).kind === 'conflict';

  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="invigilator-actions-title">
      <DialogTitle id="invigilator-actions-title">
        Assignment for {row.staff_name ?? 'staff member'} (version {row.lifecycle_version})
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            select
            label="Action"
            value={action}
            onChange={(e) => {
              startNewIntent();
              setAction(e.target.value as Action);
            }}
          >
            {targets.map((t) => (
              <MenuItem key={t} value={t}>
                Mark as {t}
              </MenuItem>
            ))}
            {isReplaceable(row.lifecycle_status) ? <MenuItem value="replace">Replace with another invigilator</MenuItem> : null}
            <MenuItem value="acknowledge">Record acknowledgment by this invigilator</MenuItem>
          </TextField>
          {targets.length === 0 && !isReplaceable(row.lifecycle_status) ? (
            <Alert severity="info">
              This assignment is {row.lifecycle_status}; it has no further lifecycle steps. Its history is kept.
            </Alert>
          ) : null}
          {action === 'replace' ? (
            <TextField
              label="Replacement staff ID"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              error={replacement !== '' && !UUID.test(replacement.trim())}
              helperText="The replacement must hold current staff authority and, where the policy requires it, a recorded acknowledgment for this slot."
            />
          ) : null}
          {needsReason && action !== '' ? (
            <TextField
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              multiline
              minRows={2}
              inputProps={{ maxLength: 500 }}
              required
            />
          ) : null}
          <Typography variant="body2" color="text.secondary">
            Corrections need the identity of the transition being corrected,
            which this screen cannot read yet, so corrections are not offered here.
          </Typography>
          {run.isSuccess ? <Alert severity="success" role="status">Recorded.</Alert> : null}
          {run.error ? <ErrorPanel error={run.error} context="invigilator assignment" /> : null}
          {conflict ? <StaleReferenceHint /> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>{run.isSuccess ? 'Close' : 'Cancel'}</Button>
        {!run.isSuccess ? (
          <Button
            variant="contained"
            disabled={!online || !valid || run.isPending || Boolean(conflict)}
            onClick={() =>
              action &&
              run.mutate(
                { row, action },
                { onSuccess: () => (action === 'acknowledge' ? onAcknowledged(row) : undefined) },
              )
            }
          >
            {run.isPending ? 'Saving...' : 'Confirm'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
}
