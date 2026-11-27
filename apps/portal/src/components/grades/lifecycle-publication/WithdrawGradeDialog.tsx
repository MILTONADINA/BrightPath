/**
 * FR-011 / US-01.11 — withdraw ONE published grade from the current projection
 * with a reason and a staff-facing notice. History is never erased: the
 * withdrawn version is appended and the published version stays as evidence.
 * After withdrawal the grade has one current state: WITHDRAWN.
 */
import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  ACADEMIC_REASON_MAX,
  withdrawGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import { formatGradeValue, GradeStateChip, LifecycleErrorAlert } from './LifecycleAlerts';
import { useIntentAction } from './useIntentAction';

interface Props {
  open: boolean;
  version: GradeVersionView | null;
  onClose: () => void;
  onWithdrawn: (withdrawn: GradeVersionView) => void;
  onStale?: () => void;
}

interface WithdrawalPayload {
  versionId: string;
  reason: string;
  notice: string;
}

export function validateWithdrawal(reason: string, notice: string) {
  const errors: { reason?: string; notice?: string } = {};
  if (!reason.trim()) errors.reason = 'A reason is required to withdraw a grade';
  else if (reason.length > ACADEMIC_REASON_MAX) errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  if (!notice.trim()) errors.notice = 'A withdrawal notice is required';
  else if (notice.length > ACADEMIC_REASON_MAX) errors.notice = `At most ${ACADEMIC_REASON_MAX} characters`;
  return errors;
}

export function WithdrawGradeDialog({ open, version, onClose, onWithdrawn, onStale }: Props) {
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');
  const [touched, setTouched] = useState(false);
  const run = useCallback(
    (intentId: string, p: WithdrawalPayload) =>
      withdrawGradeVersion(p.versionId, { intentId, reason: p.reason, notice: p.notice }),
    [],
  );
  const action = useIntentAction(run);
  const { reset } = action;

  useEffect(() => {
    if (open) {
      reset();
      setReason('');
      setNotice('');
      setTouched(false);
    }
  }, [open, version?.id, reset]);

  useEffect(() => {
    if (action.error?.kind === 'stale' || action.error?.kind === 'conflict') onStale?.();
  }, [action.error, onStale]);

  const published = version?.state === 'PUBLISHED';
  const errors = validateWithdrawal(reason, notice);
  const valid = !errors.reason && !errors.notice;

  const handleSubmit = async () => {
    setTouched(true);
    if (!version || !published || (!valid && !action.locked)) return;
    const out = await action.submit({
      versionId: version.id,
      reason: reason.trim(),
      notice: notice.trim(),
    });
    if (out) onWithdrawn(out);
  };

  const withdrawn = action.result;

  return (
    <Dialog open={open} onClose={action.pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Withdraw published grade</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {version && (
            <Typography variant="body2">
              Version {version.version}: {formatGradeValue(version.value, version.max_value)}
            </Typography>
          )}
          <TextField
            label="Reason for withdrawal"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={2}
            disabled={action.locked || action.pending || !!withdrawn}
            error={touched && !!errors.reason}
            helperText={touched ? errors.reason : 'Kept with the grade history as evidence'}
            slotProps={{ htmlInput: { maxLength: ACADEMIC_REASON_MAX } }}
          />
          <TextField
            label="Withdrawal notice (staff-facing)"
            value={notice}
            onChange={(e) => setNotice(e.target.value)}
            required
            multiline
            minRows={2}
            disabled={action.locked || action.pending || !!withdrawn}
            error={touched && !!errors.notice}
            helperText={touched ? errors.notice : 'Shown to authorized staff with the withdrawn state'}
            slotProps={{ htmlInput: { maxLength: ACADEMIC_REASON_MAX } }}
          />
          <Alert severity="info">
            The grade leaves the current published list. Its history is kept and is never erased.
          </Alert>
          {!published && (
            <Alert severity="warning" data-testid="withdraw-not-published">
              Only the current published version can be withdrawn.
            </Alert>
          )}
          <LifecycleErrorAlert error={action.error} />
          {withdrawn && (
            <Alert severity="success" data-testid="withdrawn-state">
              Current state: <GradeStateChip state={withdrawn.state} /> (version {withdrawn.version}).
              History retained.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={action.pending}>
          Close
        </Button>
        <Button
          variant="contained"
          color="warning"
          onClick={() => { void handleSubmit(); }}
          disabled={!published || action.pending || !!withdrawn}
          data-testid="withdraw-submit"
        >
          {action.locked ? 'Retry withdrawal' : 'Withdraw grade'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
