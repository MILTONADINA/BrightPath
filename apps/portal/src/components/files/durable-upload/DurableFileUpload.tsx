/**
 * Feature 15 "File upload (when enabled)" screen element (US-15.3, US-15.4).
 *
 * DENY BY DEFAULT: unless the release profile passes `enabled === true`, the
 * component renders a non-actionable notice and never calls the backend
 * (OWNER-FILE-001 / FR-018: no uploads in release 1). No route registers it.
 *
 * Honest states: Reserved, Uploading, Checking, Ready, Rejected, Expired.
 * "Checking" is never shown as attached, nothing is previewed before Ready,
 * the signed capability is never persisted or cached, failure copy says what
 * to do, and progress is announced through an aria-live region. Every state
 * is text, never color alone; controls are keyboard-operable and >= 48px.
 */
import { useId, useRef, type ChangeEvent } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import LinearProgress from '@mui/material/LinearProgress';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import {
  announcementFor,
  DURABLE_UPLOAD_LABELS,
  isBusy,
} from './durableUploadState';
import {
  useDurableFileUpload,
  type DurableUploadConclusiveOutcome,
} from './useDurableFileUpload';

export interface DurableFileUploadProps {
  /** Release-profile switch. Anything but `true` keeps the upload disabled. */
  enabled?: boolean;
  /** Server-known purpose; binds size and type policy on the backend. */
  purpose: string;
  /** School (organization) id the reservation is scoped to. */
  scopeRef: string;
  /** Purpose-specific help shown under the picker. */
  purposeHelp: string;
  /** Optional accept hint for the picker; the backend still decides. */
  accept?: string;
  label?: string;
  /**
   * Conclusive scan outcome for the confirmed file, supplied by the host from
   * an authorized backend read. Without it the file stays "Checking".
   */
  conclusiveOutcome?: DurableUploadConclusiveOutcome | null;
  /** Called once the file is confirmed into quarantine (not attached). */
  onQuarantined?: (fileId: string) => void;
}

const TOUCH = { minHeight: 48, minWidth: 48 } as const;

export function DurableFileUpload(props: DurableFileUploadProps) {
  if (props.enabled !== true) {
    return (
      <Alert severity="info" data-testid="durable-upload-disabled">
        File uploads are not available yet.
      </Alert>
    );
  }
  return <EnabledDurableFileUpload {...props} />;
}

function EnabledDurableFileUpload({
  purpose,
  scopeRef,
  purposeHelp,
  accept,
  label = 'Choose file',
  conclusiveOutcome = null,
  onQuarantined,
}: DurableFileUploadProps) {
  const inputId = useId();
  const helpId = `${inputId}-help`;
  const labelId = `${inputId}-label`;
  const inputRef = useRef<HTMLInputElement>(null);
  const { state, start, retry, reset } = useDurableFileUpload(
    { purpose, scopeRef },
    conclusiveOutcome,
    onQuarantined,
  );
  const busy = isBusy(state.phase);

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void start(file);
  };

  const chooseAgain = () => {
    reset();
    inputRef.current?.click();
  };

  return (
    <Stack spacing={1.5} data-testid="durable-upload">
      <Box>
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept={accept}
          onChange={onChange}
          disabled={busy}
          aria-labelledby={labelId}
          aria-describedby={helpId}
          style={{ position: 'absolute', width: 1, height: 1, opacity: 0, overflow: 'hidden' }}
          data-testid="durable-upload-input"
        />
        <Button
          variant="outlined"
          component="label"
          id={labelId}
          htmlFor={inputId}
          disabled={busy}
          sx={TOUCH}
        >
          {label}
        </Button>
        <Typography id={helpId} variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          {purposeHelp}
        </Typography>
      </Box>

      {state.phase !== 'idle' && (
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>
            {state.fileName}
          </Typography>
          <Chip
            size="small"
            variant="outlined"
            label={DURABLE_UPLOAD_LABELS[state.phase]}
            data-testid="durable-upload-state"
          />
        </Stack>
      )}

      {(busy || state.phase === 'checking') && (
        <LinearProgress aria-hidden="true" />
      )}

      {state.phase === 'checking' && (
        <Typography variant="body2" data-testid="durable-upload-checking">
          Uploaded. We are checking this file for safety; it is not attached yet.
        </Typography>
      )}

      {state.phase === 'ready' && (
        <Typography variant="body2" data-testid="durable-upload-ready">
          Checked and ready to use.
        </Typography>
      )}

      {(state.phase === 'rejected' || state.phase === 'expired' || state.phase === 'failed') && (
        <Alert
          severity={state.phase === 'rejected' ? 'error' : 'warning'}
          data-testid="durable-upload-problem"
          action={
            state.phase === 'failed' ? (
              <Button color="inherit" onClick={retry} sx={TOUCH}>
                Try again
              </Button>
            ) : (
              <Button color="inherit" onClick={chooseAgain} sx={TOUCH}>
                Choose file again
              </Button>
            )
          }
        >
          {state.message}
        </Alert>
      )}

      <Box
        role="status"
        aria-live="polite"
        aria-atomic="true"
        data-testid="durable-upload-live"
        sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}
      >
        {announcementFor(state)}
      </Box>
    </Stack>
  );
}

export default DurableFileUpload;
