/** A revocation is a new version and the server requires why. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';

export function RevokeDialog({
  disabled,
  onCancel,
  onConfirm,
}: {
  disabled: boolean;
  onCancel: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');
  return (
    <Dialog open onClose={onCancel} fullWidth maxWidth="xs" aria-labelledby="revoke-title">
      <DialogTitle id="revoke-title">Revoke this record</DialogTitle>
      <DialogContent>
        <TextField
          fullWidth
          margin="dense"
          label="Reason"
          required
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          inputProps={{ maxLength: 500 }}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          color="warning"
          variant="contained"
          disabled={disabled || !reason.trim()}
          onClick={() => onConfirm(reason.trim())}
        >
          Draft revocation
        </Button>
      </DialogActions>
    </Dialog>
  );
}
