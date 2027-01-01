/** Feature 38 FR-015.b: end one authority, with a reason. History is kept. */
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material';
import {
  handoverErrorText,
  revokeHandoverAuthority,
  type HandoverAuthority,
} from '@/lib/api/transport/handover-authorities';

export function RevokeHandoverDialog({
  authority,
  onClose,
  onRevoked,
}: {
  authority: HandoverAuthority;
  onClose: () => void;
  onRevoked: () => void;
}) {
  const [reason, setReason] = useState('');
  const revoke = useMutation({
    mutationFn: () => revokeHandoverAuthority(authority.id, reason.trim()),
    onSuccess: onRevoked,
  });
  return (
    <Dialog open onClose={revoke.isPending ? undefined : onClose} fullWidth aria-labelledby="revoke-title">
      <DialogTitle id="revoke-title">Revoke handover authority</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>Recipient {authority.recipient_ref} will no longer be authorised.</Typography>
        <TextField
          label="Reason for revoking"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          slotProps={{ htmlInput: { maxLength: 500 } }}
          required
          fullWidth
          autoFocus
        />
        {revoke.isError && <Alert severity="error" sx={{ mt: 2 }}>{handoverErrorText(revoke.error)}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={revoke.isPending}>Cancel</Button>
        <Button color="error" variant="contained" disabled={!reason.trim() || revoke.isPending} onClick={() => revoke.mutate()}>
          Confirm revocation
        </Button>
      </DialogActions>
    </Dialog>
  );
}
