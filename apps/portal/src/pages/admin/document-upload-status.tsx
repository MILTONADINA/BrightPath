/**
 * Feature 79 FR-004 (Screen Requirements) - document upload states.
 *
 * - Progress with cancel while uploading (AbortController; progress exposed
 *   to assistive tech through the MUI progressbar role and a live region).
 * - "Awaiting safety check" for a quarantined file.
 * - "This file type is not allowed" for UNSUPPORTED_CONTENT_TYPE or a rejected file.
 * - "You do not have access to this file" for a denial.
 * - Offline: upload is disabled with an explicit message (online-only; no
 *   queued or replayed writes).
 * The state is chosen from the backend error CODE (envelope `error.code`),
 * never from the HTTP status. A file is never previewed inline here.
 */
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import { UPLOAD_MESSAGES } from './document-upload-status.helpers';

export type UploadPhase =
  | 'idle'
  | 'uploading'
  | 'done'
  | 'cancelled'
  | 'quarantined'
  | 'not_allowed'
  | 'denied'
  | 'too_large'
  | 'failed';

export const OFFLINE_UPLOAD_MESSAGE =
  'You are offline. Uploading a document needs an internet connection.';

const ERROR_PHASES: ReadonlySet<UploadPhase> = new Set([
  'quarantined',
  'not_allowed',
  'denied',
  'too_large',
  'failed',
]);

export interface UploadFlowState {
  phase: UploadPhase;
  progress: number;
}

export interface DocumentUploadStatusProps extends UploadFlowState {
  online: boolean;
  onCancel: () => void;
}

/**
 * The live region is always mounted so assistive tech announces each change;
 * errors use role="alert", progress and success role="status".
 */
export function DocumentUploadStatus({ phase, progress, online, onCancel }: DocumentUploadStatusProps) {
  const isError = online && ERROR_PHASES.has(phase);
  const message = !online
    ? OFFLINE_UPLOAD_MESSAGE
    : phase === 'uploading'
      ? `${UPLOAD_MESSAGES.uploading} ${progress}%`
      : UPLOAD_MESSAGES[phase];
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <Box
        role={isError || !online ? 'alert' : 'status'}
        aria-live={isError || !online ? 'assertive' : 'polite'}
        aria-atomic="true"
        data-upload-phase={online ? phase : 'offline'}
        sx={{ color: isError || !online ? 'error.main' : 'text.secondary', minHeight: '1.25rem' }}
      >
        {message}
      </Box>
      {online && phase === 'uploading' && (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <LinearProgress
            variant="determinate"
            value={progress}
            aria-label="Upload progress"
            sx={{ flex: 1 }}
          />
          <Button size="small" variant="outlined" onClick={onCancel}>
            Cancel upload
          </Button>
        </Box>
      )}
    </Box>
  );
}
