/**
 * FR-010 / US-01.10 — append ONE reasoned correction of a published grade as a
 * linked version. The prior published value is shown read-only as history: it
 * is never edited or deleted. Re-publication follows the configured approval
 * path, and a stale or concurrent correction is refused (both versions kept).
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
import {
  ACADEMIC_DECIMAL_PATTERN,
  ACADEMIC_REASON_MAX,
  correctGradeVersion,
  type GradeVersionView,
} from '@/lib/api/academic-publication/grade-publication';
import { formatGradeValue, LifecycleErrorAlert } from './LifecycleAlerts';
import { useIntentAction } from './useIntentAction';

interface Props {
  open: boolean;
  /** The current PUBLISHED version being corrected. */
  version: GradeVersionView | null;
  onClose: () => void;
  onCorrected: (correction: GradeVersionView) => void;
  /** Called when the server reports a stale base so the caller reloads history. */
  onStale?: () => void;
}

interface CorrectionPayload {
  versionId: string;
  value: string;
  reason: string;
}

export function validateCorrection(value: string, reason: string, maxValue: string | null) {
  const errors: { value?: string; reason?: string } = {};
  const v = value.trim();
  if (!v) errors.value = 'Enter the corrected value';
  else if (!ACADEMIC_DECIMAL_PATTERN.test(v)) errors.value = 'Use a plain decimal, e.g. 47 or 47.5';
  else if (maxValue !== null && Number(v) > Number(maxValue))
    errors.value = `The value cannot exceed ${maxValue}`;
  if (!reason.trim()) errors.reason = 'A reason is required for every correction';
  else if (reason.length > ACADEMIC_REASON_MAX)
    errors.reason = `At most ${ACADEMIC_REASON_MAX} characters`;
  return errors;
}

export function CorrectGradeDialog({ open, version, onClose, onCorrected, onStale }: Props) {
  const [value, setValue] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const run = useCallback(
    (intentId: string, p: CorrectionPayload) =>
      correctGradeVersion(p.versionId, { intentId, value: p.value, reason: p.reason }),
    [],
  );
  const action = useIntentAction(run);
  const { reset } = action;

  useEffect(() => {
    if (open) {
      reset();
      setValue('');
      setReason('');
      setTouched(false);
    }
  }, [open, version?.id, reset]);

  useEffect(() => {
    if (action.error?.kind === 'stale') onStale?.();
  }, [action.error, onStale]);

  const published = version?.state === 'PUBLISHED';
  const errors = validateCorrection(value, reason, version?.max_value ?? null);
  const valid = !errors.value && !errors.reason;

  const handleSubmit = async () => {
    setTouched(true);
    if (!version || !published || (!valid && !action.locked)) return;
    const out = await action.submit({
      versionId: version.id,
      value: value.trim(),
      reason: reason.trim(),
    });
    if (out) onCorrected(out);
  };

  return (
    <Dialog open={open} onClose={action.pending ? undefined : onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Correct published grade</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField
            label="Prior published value (history, read-only)"
            value={version ? formatGradeValue(version.value, version.max_value) : ''}
            slotProps={{ input: { readOnly: true } }}
            helperText={version ? `Version ${version.version} stays unchanged as history` : ''}
            disabled
          />
          <TextField
            label="Corrected value"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
            disabled={action.locked || action.pending}
            error={touched && !!errors.value}
            helperText={touched ? errors.value : `Maximum ${version?.max_value ?? ''}`}
            slotProps={{ htmlInput: { inputMode: 'decimal' } }}
          />
          <TextField
            label="Reason for correction"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            required
            multiline
            minRows={2}
            disabled={action.locked || action.pending}
            error={touched && !!errors.reason}
            helperText={touched ? errors.reason : 'Recorded with the correction and kept in history'}
            slotProps={{ htmlInput: { maxLength: ACADEMIC_REASON_MAX } }}
          />
          <Alert severity="info">
            The correction is appended as a new linked version and follows the configured approval
            path before it is re-published.
          </Alert>
          {!published && (
            <Alert severity="warning" data-testid="correct-not-published">
              Only the current published version can be corrected.
            </Alert>
          )}
          <LifecycleErrorAlert error={action.error} />
          {action.result && (
            <Alert severity="success" data-testid="correction-appended">
              Correction appended as version {action.result.version} (
              {action.result.state.toLowerCase()}).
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
          onClick={() => { void handleSubmit(); }}
          disabled={!published || action.pending || !!action.result}
          data-testid="correction-submit"
        >
          {action.locked ? 'Retry correction' : 'Append correction'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
