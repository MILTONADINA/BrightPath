/**
 * Withdrawal confirmation (US-14.5). MUI Dialog traps focus while open and
 * returns it to the control that opened it on close (WCAG 2.2 AA). The body
 * restates the effect: the active enrolment ends, fees, grades and records
 * are kept.
 */
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { WITHDRAW_COPY as COPY } from './withdraw-copy';

export interface WithdrawConfirmDialogProps {
  open: boolean;
  dateLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function WithdrawConfirmDialog({ open, dateLabel, busy, onConfirm, onCancel }: WithdrawConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={busy ? undefined : onCancel}
      aria-labelledby="withdraw-confirm-title"
      aria-describedby="withdraw-confirm-body"
    >
      <DialogTitle id="withdraw-confirm-title">{COPY.confirmTitle}</DialogTitle>
      <DialogContent>
        <DialogContentText id="withdraw-confirm-body">{COPY.confirmBody}</DialogContentText>
        <DialogContentText sx={{ mt: 1, fontWeight: 600 }}>{COPY.confirmDate(dateLabel)}</DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel} disabled={busy} sx={{ minHeight: 48 }}>
          {COPY.cancel}
        </Button>
        <Button
          onClick={onConfirm}
          disabled={busy}
          variant="contained"
          color="primary"
          sx={{ minHeight: 48 }}
          startIcon={busy ? <CircularProgress size={16} aria-hidden /> : undefined}
        >
          {busy ? COPY.working : COPY.confirm}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
