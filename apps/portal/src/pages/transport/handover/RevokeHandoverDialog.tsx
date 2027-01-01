/** Feature 38 FR-015.b: end one authority, with a reason. History is kept. */
import { newIntentId } from '@/lib/domain-persistence/intent-id';
import { useRef, useState } from 'react';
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
  const sending = useRef(false);
  const intent = useRef<{ reason: string; id: string } | null>(null);
  const revoke = useMutation({
    mutationFn: (request: { reason: string; id: string }) =>
      revokeHandoverAuthority(authority.id, request.reason, request.id),
    onSuccess: () => {
      intent.current = null;
      onRevoked();
    },
    onSettled: () => { sending.current = false; },
  });
  function send() {
    if (sending.current || !reason.trim()) return;
    if (intent.current?.reason !== reason.trim()) {
      intent.current = { reason: reason.trim(), id: newIntentId() };
    }
    sending.current = true;
    revoke.mutate(intent.current);
  }
  return (
    <Dialog open onClose={revoke.isPending ? undefined : onClose} fullWidth aria-labelledby="revoke-title">
      <DialogTitle id="revoke-title">Revoke handover authority</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>Recipient {authority.recipient_ref} will no longer be authorised.</Typography>
        <TextField
          label="Reason for revoking"
          value={reason}
          disabled={revoke.isPending}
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
        <Button color="error" variant="contained" disabled={!reason.trim() || revoke.isPending} onClick={send}>
          Confirm revocation
        </Button>
      </DialogActions>
    </Dialog>
  );
}
