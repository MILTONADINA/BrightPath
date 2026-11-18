/**
 * Tenant lifecycle confirmation (feature 14, FR-011). Collects the reason and,
 * for archive, the effective time labelled with its time zone, and restates
 * that no data is deleted. MUI Dialog traps focus while open and returns it to
 * the button that opened it (WCAG 2.2 AA).
 */
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import type { TenantLifecycleTransition } from '@/lib/api/platform-tenant-lifecycle';
import { COPY, TRANSITION_LABEL, localInputToInstant, localTimeZone } from './tenant-lifecycle-copy';

export interface LifecycleDialogValues {
  reason: string;
  /** `YYYY-MM-DDTHH:mm` in the operator's zone (archive only). */
  effectiveLocal: string;
}

export interface TenantLifecycleDialogProps {
  transition: TenantLifecycleTransition | null;
  values: LifecycleDialogValues;
  busy: boolean;
  onChange: (values: LifecycleDialogValues) => void;
  onConfirm: () => void;
  onCancel: () => void;
}

export function lifecycleDialogComplete(
  transition: TenantLifecycleTransition,
  values: LifecycleDialogValues
): boolean {
  const reason = values.reason.trim();
  if (reason.length < 1 || reason.length > 500) return false;
  return transition === 'RESTORE' || localInputToInstant(values.effectiveLocal) !== null;
}

export function TenantLifecycleDialog({
  transition,
  values,
  busy,
  onChange,
  onConfirm,
  onCancel,
}: TenantLifecycleDialogProps) {
  const T = COPY.lifecycle;
  const open = transition !== null;
  const label = transition ? TRANSITION_LABEL[transition] : '';
  const complete = transition !== null && lifecycleDialogComplete(transition, values);

  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      aria-labelledby="tenant-lifecycle-dialog-title"
      aria-describedby="tenant-lifecycle-dialog-note"
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle id="tenant-lifecycle-dialog-title">{T.confirmTitle(label)}</DialogTitle>
      <DialogContent sx={{ display: 'grid', gap: 2, pt: 1 }}>
        <Alert id="tenant-lifecycle-dialog-note" severity="info" icon={<InfoOutlinedIcon fontSize="inherit" />}>
          {transition === 'RESTORE' ? T.restoreNote : T.archiveNote}
        </Alert>
        <TextField
          id="tenant-lifecycle-reason"
          label={T.reasonLabel}
          helperText={T.reasonHelp}
          value={values.reason}
          onChange={(event) => onChange({ ...values, reason: event.target.value })}
          disabled={busy}
          required
          multiline
          minRows={2}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
        {transition === 'ARCHIVE' && (
          <TextField
            id="tenant-lifecycle-effective"
            type="datetime-local"
            label={T.effectiveLabel(localTimeZone())}
            helperText={T.effectiveHelp}
            value={values.effectiveLocal}
            onChange={(event) => onChange({ ...values, effectiveLocal: event.target.value })}
            disabled={busy}
            required
            slotProps={{ inputLabel: { shrink: true } }}
          />
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy} sx={{ minHeight: 48 }}>
          {T.cancel}
        </Button>
        <Button
          variant="contained"
          onClick={onConfirm}
          disabled={busy || !complete}
          sx={{ minHeight: 48 }}
          startIcon={busy ? <CircularProgress size={16} aria-hidden /> : undefined}
        >
          {busy ? T.working : T.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
