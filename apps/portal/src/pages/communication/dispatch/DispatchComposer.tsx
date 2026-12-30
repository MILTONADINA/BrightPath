/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The conversation dispatch
 * action. A message is shown as accepted only after the server answers; while the
 * request is pending, or after it fails, nothing is shown as accepted. One intent id
 * is kept per message, so a retry of the same message reuses it and the server returns
 * the same operations instead of sending twice.
 */

import { useRef, useState, type FormEvent } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import {
  acceptCommDispatch,
  COMM_DISPATCH_BODY_LIMIT,
  type CommDispatchAccepted,
} from '@/lib/api/comm-dispatch-accept';

export interface DispatchComposerProps {
  messageRef: string;
  audienceRef: string;
  messagePreview: string;
  onAccepted?: (result: CommDispatchAccepted) => void;
}

type ComposerStatus = 'idle' | 'sending' | 'accepted' | 'failed';

export default function DispatchComposer({
  messageRef,
  audienceRef,
  messagePreview,
  onAccepted,
}: DispatchComposerProps) {
  const [status, setStatus] = useState<ComposerStatus>('idle');
  const [accepted, setAccepted] = useState<CommDispatchAccepted | null>(null);
  const intentRef = useRef<string>(crypto.randomUUID());
  const intentRequestRef = useRef<string | null>(null);

  const trimmed = messagePreview.trim();
  const canSend =
    status !== 'sending' &&
    status !== 'accepted' &&
    trimmed.length > 0 &&
    Boolean(messageRef && audienceRef);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSend) return;
    // References are opaque selectors; the server resolves every authority input.
    const request = JSON.stringify([messageRef, audienceRef]);
    if (intentRequestRef.current !== request) {
      intentRef.current = crypto.randomUUID();
      intentRequestRef.current = request;
    }
    setStatus('sending');
    try {
      const result = await acceptCommDispatch({
        intent_id: intentRef.current,
        message_ref: messageRef,
        audience_ref: audienceRef,
        channels: ['sms'],
      });
      setAccepted(result);
      setStatus('accepted');
      onAccepted?.(result);
    } catch {
      setStatus('failed');
    }
  }

  return (
    <form
      onSubmit={(event) => {
        void submit(event);
      }}
      aria-label="Send a message"
    >
      <Stack spacing={2}>
        <TextField
          label="Message"
          value={messagePreview}
          multiline
          minRows={3}
          disabled={status === 'sending' || status === 'accepted'}
          helperText={`${messagePreview.length} of ${COMM_DISPATCH_BODY_LIMIT} characters`}
          slotProps={{ htmlInput: { readOnly: true, maxLength: COMM_DISPATCH_BODY_LIMIT } }}
        />
        {!audienceRef ? (
          <Typography variant="body2">Choose an authorized audience to send to.</Typography>
        ) : null}
        {status === 'failed' ? (
          <Alert severity="error">Not confirmed. Retry sends the same message once.</Alert>
        ) : null}
        {status === 'accepted' && accepted ? (
          <Alert severity="success">
            Accepted for {accepted.operation_refs.length} recipient
            {accepted.operation_refs.length === 1 ? '' : 's'}. Delivery is shown on the delivery
            status page.
          </Alert>
        ) : null}
        <Button type="submit" variant="contained" disabled={!canSend} sx={{ minHeight: 48 }}>
          {status === 'failed' ? 'Retry' : 'Send'}
        </Button>
      </Stack>
    </form>
  );
}
