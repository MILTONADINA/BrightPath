/**
 * features/feature-09 FR-023 (BP-COMMS-PROVIDER-CHANNEL-001). The conversation dispatch
 * action. A message is shown as accepted only after the server answers; while the
 * request is pending, or after it fails, nothing is shown as accepted. One intent id
 * is kept per school and reviewed content, also after the form is left and opened
 * again, so a retry returns the same operations instead of sending twice.
 */

import { useState, type FormEvent } from 'react';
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

const intents = new Map<string, string>();

function intentFor(request: string): string {
  const id = intents.get(request) ?? crypto.randomUUID();
  intents.set(request, id);
  return id;
}

const isChangedContent = (error: unknown) => {
  const data = (error as { response?: { data?: { code?: string; error?: { code?: string } } } })
    ?.response?.data;
  return (data?.error?.code ?? data?.code) === 'COMM_DISPATCH_CONTENT_CHANGED';
};

export interface DispatchComposerProps {
  schoolId: string;
  reviewedDigest: string;
  messageRef: string;
  audienceRef: string;
  messagePreview: string;
  onAccepted?: (result: CommDispatchAccepted) => void;
  /** The words changed after the preview: nothing was sent. */
  onContentChanged?: () => void;
}

type ComposerStatus = 'idle' | 'sending' | 'accepted' | 'failed' | 'changed';

export default function DispatchComposer({
  schoolId,
  reviewedDigest,
  messageRef,
  audienceRef,
  messagePreview,
  onAccepted,
  onContentChanged,
}: DispatchComposerProps) {
  const [status, setStatus] = useState<ComposerStatus>('idle');
  const [accepted, setAccepted] = useState<CommDispatchAccepted | null>(null);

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
    const intentId = intentFor(JSON.stringify([schoolId, messageRef, audienceRef, reviewedDigest]));
    setStatus('sending');
    try {
      const result = await acceptCommDispatch({
        intent_id: intentId,
        message_ref: messageRef,
        audience_ref: audienceRef,
        channels: ['sms'],
        reviewed_digest: reviewedDigest,
      });
      setAccepted(result);
      setStatus('accepted');
      onAccepted?.(result);
    } catch (error) {
      if (isChangedContent(error)) {
        setStatus('changed');
        onContentChanged?.();
      } else setStatus('failed');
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
        {status === 'changed' ? (
          <Alert severity="warning">
            The words changed after you read them. Nothing was sent. Read them again.
          </Alert>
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
