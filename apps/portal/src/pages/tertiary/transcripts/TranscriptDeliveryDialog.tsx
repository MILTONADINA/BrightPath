/**
 * FR-017 / US-90.9: record that a transcript was delivered to an authorized recipient for
 * a permitted purpose. The form has no outcome field: nobody can assert here that the
 * recipient received, accepted, recognized or relied on it.
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { TranscriptDeliveryRecord, TranscriptSelection } from '@/lib/api/transcript-issuance';
import { useIntentId, useRecordTranscriptDelivery } from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptSaveError } from './transcript-errors';
import { TranscriptStateAlert } from './TranscriptQueueStates';

interface Props {
  open: boolean;
  requestId: string;
  selection: TranscriptSelection;
  disabled: boolean;
  onClose: () => void;
  onRecorded: (delivery: TranscriptDeliveryRecord) => void;
}

export function TranscriptDeliveryDialog({ open, requestId, selection, disabled, onClose, onRecorded }: Props) {
  const [deliveredAt, setDeliveredAt] = useState('');
  const mutation = useRecordTranscriptDelivery(requestId);
  const { intentFor, rotate } = useIntentId();
  const ready = deliveredAt !== '' && !disabled;

  const submit = () => {
    if (!ready) return;
    const body = {
      purpose_code: selection.purpose_code,
      recipient_id: selection.recipient_id,
      delivered_at: new Date(deliveredAt).toISOString(),
    };
    const intent_id = intentFor(JSON.stringify(body));
    mutation.mutate(
      { ...body, intent_id },
      {
        onSuccess: (delivery) => {
          rotate();
          onRecorded(delivery);
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="transcript-delivery-title">
      <DialogTitle id="transcript-delivery-title">Record delivery</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">
            This records delivery only. It does not say that {selection.recipient_id} received, accepted or
            relied on the transcript.
          </Alert>
          <TextField label="Purpose code" value={selection.purpose_code} InputProps={{ readOnly: true }} />
          <TextField label="Recipient identifier" value={selection.recipient_id} InputProps={{ readOnly: true }} />
          <TextField
            type="datetime-local"
            label="Delivered at"
            value={deliveredAt}
            onChange={(e) => setDeliveredAt(e.target.value)}
            InputLabelProps={{ shrink: true }}
            required
          />
          {mutation.isError && <TranscriptStateAlert error={classifyTranscriptSaveError(mutation.error)} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!ready || mutation.isPending}>
          Record delivery
        </Button>
      </DialogActions>
    </Dialog>
  );
}
