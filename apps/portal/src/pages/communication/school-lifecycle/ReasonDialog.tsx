/** Confirms a publish or signature with the reason the record keeps. */
import { useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material';

interface Props {
  title: string;
  confirmLabel: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}

export function ReasonDialog({ title, confirmLabel, busy, onCancel, onConfirm }: Props) {
  const [reason, setReason] = useState('');
  return (
    <Dialog
      open
      onClose={() => !busy && onCancel()}
      aria-labelledby="school-reason-title"
      fullWidth
    >
      <DialogTitle id="school-reason-title">{title}</DialogTitle>
      <DialogContent>
        <TextField
          autoFocus
          fullWidth
          required
          multiline
          margin="dense"
          label="Reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
        />
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
        <Button
          sx={{ minHeight: 48 }}
          variant="contained"
          disabled={busy || !reason.trim()}
          onClick={() => onConfirm(reason.trim())}
        >
          {confirmLabel}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
