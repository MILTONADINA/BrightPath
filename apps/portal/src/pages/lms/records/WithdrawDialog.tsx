/** A withdrawal is a draft too: another person publishes it. */
import { useState } from 'react';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';

export function WithdrawDialog({
  disabled,
  onCancel,
  onConfirm,
}: {
  disabled: boolean;
  onCancel: () => void;
  onConfirm: (reason: string, evidenceRef: string) => void;
}) {
  const [reason, setReason] = useState('');
  const [evidenceRef, setEvidenceRef] = useState('');
  return (
    <Dialog open onClose={onCancel} aria-labelledby="withdraw-title" fullWidth>
      <DialogTitle id="withdraw-title">Draft a withdrawal</DialogTitle>
      <DialogContent>
        <TextField
          fullWidth
          margin="normal"
          label="Why withdraw"
          slotProps={{ htmlInput: { maxLength: 500 } }}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
        <TextField
          fullWidth
          margin="normal"
          label="Withdrawal evidence"
          slotProps={{ htmlInput: { maxLength: 128 } }}
          value={evidenceRef}
          onChange={(event) => setEvidenceRef(event.target.value)}
        />
      </DialogContent>
      <DialogActions>
        <Button onClick={onCancel}>Cancel</Button>
        <Button
          variant="contained"
          disabled={disabled || !reason.trim() || !evidenceRef.trim()}
          onClick={() => onConfirm(reason.trim(), evidenceRef.trim())}
        >
          Save withdrawal draft
        </Button>
      </DialogActions>
    </Dialog>
  );
}
