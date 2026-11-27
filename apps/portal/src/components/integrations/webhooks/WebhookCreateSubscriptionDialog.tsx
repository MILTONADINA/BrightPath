/**
 * FR-002 create: HTTPS destination plus event types. The server enforces the
 * event allowlist and starts the subscription in PENDING_VERIFICATION. No
 * secret is entered here; the server issues it once (FR-003).
 *
 * The intent id stays stable while the payload is unchanged, so a retry after
 * a lost response replays the same intent instead of creating a second
 * subscription; editing the payload starts a new intent.
 */
import { useMemo, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import {
  newWebhookIntentId,
  type WebhookCreateInput,
  type WebhookSecretReveal,
} from '@/lib/api/integrations/webhook-subscriptions';
import {
  describeWebhookError,
  parseWebhookEvents,
  validateWebhookUrl,
  WEBHOOK_URL_MAX,
  type WebhookErrorInfo,
} from './webhook-view-helpers';

export interface WebhookCreateSubscriptionDialogProps {
  open: boolean;
  disabled: boolean;
  onClose: () => void;
  onCreate: (input: WebhookCreateInput, intentId: string) => Promise<WebhookSecretReveal>;
  onCreated: (reveal: WebhookSecretReveal) => void;
}

export function WebhookCreateSubscriptionDialog(props: WebhookCreateSubscriptionDialogProps) {
  const { open, disabled, onClose, onCreate, onCreated } = props;
  const [url, setUrl] = useState('');
  const [eventsText, setEventsText] = useState('');
  const [touched, setTouched] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<WebhookErrorInfo | null>(null);
  const intent = useRef<{ digest: string; id: string } | null>(null);

  const urlError = validateWebhookUrl(url);
  const parsed = useMemo(() => parseWebhookEvents(eventsText), [eventsText]);
  const invalid = urlError !== null || parsed.error !== null;

  const reset = () => {
    setUrl('');
    setEventsText('');
    setTouched(false);
    setFailure(null);
    intent.current = null;
  };

  const close = () => {
    if (pending) return;
    reset();
    onClose();
  };

  const submit = async () => {
    setTouched(true);
    if (invalid || disabled) return;
    const input = { url: url.trim(), events: parsed.events };
    const digest = JSON.stringify(input);
    if (!intent.current || intent.current.digest !== digest) {
      intent.current = { digest, id: newWebhookIntentId() };
    }
    setPending(true);
    setFailure(null);
    try {
      const reveal = await onCreate(input, intent.current.id);
      reset();
      onCreated(reveal);
    } catch (error) {
      setFailure(describeWebhookError(error));
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog open={open} onClose={close} aria-labelledby="webhook-create-title" fullWidth maxWidth="sm">
      <DialogTitle id="webhook-create-title">Add webhook</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          {failure && (
            <Alert severity="error" role="alert">
              {failure.message}
              {failure.correlationId && ` Reference: ${failure.correlationId}`}
            </Alert>
          )}
          <TextField
            label="Destination URL"
            placeholder="https://hooks.example.org/brightpath"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched && urlError !== null}
            helperText={touched && urlError ? urlError : 'Public HTTPS address only. It is verified before use.'}
            required
            autoFocus
            fullWidth
            disabled={disabled || pending}
            slotProps={{ htmlInput: { maxLength: WEBHOOK_URL_MAX, inputMode: 'url' } }}
          />
          <TextField
            label="Event types"
            placeholder="attendance.marked, grades.published"
            value={eventsText}
            onChange={(e) => setEventsText(e.target.value)}
            onBlur={() => setTouched(true)}
            error={touched && parsed.error !== null}
            helperText={
              touched && parsed.error
                ? parsed.error
                : 'Separate with commas. Only event types approved for this school are accepted.'
            }
            required
            multiline
            minRows={2}
            fullWidth
            disabled={disabled || pending}
          />
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={pending}>
          Cancel
        </Button>
        <Button
          variant="contained"
          onClick={() => void submit()}
          disabled={disabled || pending || (touched && invalid)}
        >
          {pending ? 'Creating...' : 'Create webhook'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
