/**
 * FR-016 / US-90.9: select purpose, recipient and transcript type. The server checks the
 * disclosure grant for this exact purpose and recipient; the purpose alone authorizes
 * nothing, and substituting the recipient is a new selection that must be re-authorized.
 * No transcript type is preselected (BR-06: no default "official").
 */
import { useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import type { TranscriptAuthenticity, TranscriptSelection } from '@/lib/api/transcript-issuance';
import { useIntentId, useSelectTranscriptRequest } from '@/hooks/useTranscriptIssuance';
import { classifyTranscriptError } from './transcript-errors';
import { PURPOSE_NOTE, RECIPIENT_CHANGE_NOTE, recipientChanged } from './transcript-labels';
import { TranscriptStateAlert } from './TranscriptQueueStates';

interface Props {
  open: boolean;
  requestId: string;
  previous: TranscriptSelection | null;
  disabled: boolean;
  onClose: () => void;
  onSelected: (selection: TranscriptSelection) => void;
}

export function DisclosureSelectionDialog({ open, requestId, previous, disabled, onClose, onSelected }: Props) {
  const [purpose, setPurpose] = useState(previous?.purpose_code ?? '');
  const [recipient, setRecipient] = useState(previous?.recipient_id ?? '');
  const [type, setType] = useState<TranscriptAuthenticity | ''>(previous?.transcript_type ?? '');
  const mutation = useSelectTranscriptRequest(requestId);
  const { intentFor, rotate } = useIntentId();
  const changed = recipientChanged(previous?.recipient_id, recipient);
  const ready = purpose.trim() !== '' && recipient.trim() !== '' && type !== '' && !disabled;

  const submit = () => {
    if (!ready || type === '') return;
    const body = { purpose_code: purpose.trim(), recipient_id: recipient.trim(), transcript_type: type };
    const intent_id = intentFor(JSON.stringify(body));
    mutation.mutate(
      { ...body, intent_id },
      {
        onSuccess: (selection) => {
          rotate();
          onSelected(selection);
          onClose();
        },
      },
    );
  };

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" aria-labelledby="transcript-selection-title">
      <DialogTitle id="transcript-selection-title">Purpose and recipient</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <Alert severity="info">{PURPOSE_NOTE}</Alert>
          <TextField
            label="Purpose code"
            value={purpose}
            onChange={(e) => setPurpose(e.target.value)}
            inputProps={{ maxLength: 64 }}
            required
          />
          <TextField
            label="Recipient identifier"
            value={recipient}
            onChange={(e) => setRecipient(e.target.value)}
            inputProps={{ maxLength: 200 }}
            required
          />
          {changed && (
            <Alert severity="warning" data-testid="transcript-recipient-reauthorize">
              {RECIPIENT_CHANGE_NOTE}
            </Alert>
          )}
          <FormControl required>
            <FormLabel id="transcript-type-label">Transcript type</FormLabel>
            <RadioGroup
              aria-labelledby="transcript-type-label"
              value={type}
              onChange={(e) => setType(e.target.value as TranscriptAuthenticity)}
            >
              <FormControlLabel value="official" control={<Radio />} label="Official" />
              <FormControlLabel value="unofficial" control={<Radio />} label="Unofficial" />
            </RadioGroup>
          </FormControl>
          {mutation.isError && <TranscriptStateAlert error={classifyTranscriptError(mutation.error)} />}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={!ready || mutation.isPending}>
          {changed ? 'Re-authorize for new recipient' : 'Check disclosure and select'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
