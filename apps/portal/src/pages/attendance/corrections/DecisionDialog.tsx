import { useState } from 'react';
import { Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField, Typography } from '@mui/material';
import { useMutation } from '@tanstack/react-query';
import { decideCorrection, markLabel, type PendingCorrection } from '@/lib/api/attendance-corrections';
import { intentFor } from './correction-intent';
import { refusalText } from './correction-refusal';

interface Props {
  personKey: string;
  request: PendingCorrection;
  decision: 'approve' | 'reject';
  onClose: (done: boolean) => void;
}

export function DecisionDialog({ personKey, request, decision, onClose }: Props) {
  const [reason, setReason] = useState('');
  const send = useMutation({
    mutationFn: () => {
      const content = { decision, base_version_no: request.base_version_no, reason: reason.trim() };
      const intent_id = intentFor([personKey, request.request_id, decision, content.base_version_no, content.reason]);
      return decideCorrection(request.request_id, { intent_id, ...content });
    },
    onSuccess: () => onClose(true),
  });
  const verb = decision === 'approve' ? 'Approve' : 'Reject';
  return (
    <Dialog open fullWidth maxWidth="sm" onClose={() => onClose(false)}>
      <DialogTitle>{verb} the correction for {request.learner_name}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Typography>
            {request.date}: {markLabel(request.base_status)} to {markLabel(request.status)}. {request.reason}
          </Typography>
          <TextField label="Decision reason" value={reason} multiline onChange={(e) => setReason(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
          {send.isError && <Alert severity="error">{refusalText(send.error)}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button sx={{ minHeight: 48 }} onClick={() => onClose(false)}>Cancel</Button>
        <Button sx={{ minHeight: 48 }} variant="contained" disabled={!reason.trim() || send.isPending} onClick={() => send.mutate()}>
          {verb} correction
        </Button>
      </DialogActions>
    </Dialog>
  );
}
