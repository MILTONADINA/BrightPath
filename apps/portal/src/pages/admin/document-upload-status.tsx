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
import { useCallback, useEffect, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import type { UploadDocumentInput } from '@/lib/api/documents';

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

export const UPLOAD_MESSAGES: Readonly<Record<UploadPhase, string>> = {
  idle: '',
  uploading: 'Uploading',
  done: 'Upload complete',
  cancelled: 'Upload cancelled',
  quarantined: 'Awaiting safety check',
  not_allowed: 'This file type is not allowed',
  denied: 'You do not have access to this file',
  too_large: 'This file is too large to upload',
  failed: 'The upload failed. Please try again.',
};

const ERROR_PHASES: ReadonlySet<UploadPhase> = new Set([
  'quarantined',
  'not_allowed',
  'denied',
  'too_large',
  'failed',
]);

const NOT_ALLOWED_CODES = new Set([
  'SECURITY.CONTENT_TYPE.UNSUPPORTED',
  'UNSUPPORTED_CONTENT_TYPE',
  'FILE.TYPE_NOT_ALLOWED',
]);
const DENIED_CODES = new Set([
  'FORBIDDEN',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED',
  'AUTH.ROLE.INSUFFICIENT',
  'AUTH.TENANT.MISMATCH',
  'AUTH.IMPERSONATION.DENIED',
]);
const TOO_LARGE_CODES = new Set([
  'PAYLOAD_TOO_LARGE',
  'SECURITY.PAYLOAD.TOO_LARGE',
  'FILE.SIZE_EXCEEDED',
]);
const FILE_NOT_USABLE_CODES = new Set(['SECURITY.FILE.NOT_USABLE', 'FILE_NOT_USABLE']);

interface ErrorEnvelope {
  code?: unknown;
  details?: { lifecycle_state?: unknown } | null;
}

function envelopeOf(error: unknown): ErrorEnvelope | undefined {
  if (typeof error !== 'object' || error === null) return undefined;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return undefined;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) return nested as ErrorEnvelope;
  return data as ErrorEnvelope;
}

function isCancellation(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;
  const { code, name } = error as { code?: unknown; name?: unknown };
  return code === 'ERR_CANCELED' || name === 'CanceledError' || name === 'AbortError';
}

/** Map an upload failure to its screen state by error code only. */
export function uploadPhaseFromError(error: unknown): UploadPhase {
  if (isCancellation(error)) return 'cancelled';
  const envelope = envelopeOf(error);
  const code = typeof envelope?.code === 'string' ? envelope.code : undefined;
  if (!code) return 'failed';
  if (FILE_NOT_USABLE_CODES.has(code)) {
    return envelope?.details?.lifecycle_state === 'rejected' ? 'not_allowed' : 'quarantined';
  }
  if (NOT_ALLOWED_CODES.has(code)) return 'not_allowed';
  if (DENIED_CODES.has(code)) return 'denied';
  if (TOO_LARGE_CODES.has(code)) return 'too_large';
  return 'failed';
}

export interface UploadFlowState {
  phase: UploadPhase;
  progress: number;
}

/** Drives one upload at a time with progress and cancel. */
export function useDocumentUploadFlow(upload: (input: UploadDocumentInput) => Promise<unknown>) {
  const [state, setState] = useState<UploadFlowState>({ phase: 'idle', progress: 0 });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const start = useCallback(
    async (file: File) => {
      controllerRef.current?.abort();
      const controller = new AbortController();
      controllerRef.current = controller;
      setState({ phase: 'uploading', progress: 0 });
      try {
        await upload({
          title: file.name,
          document_type: 'other',
          file,
          transport: {
            signal: controller.signal,
            onProgress: (progress) =>
              setState((current) =>
                current.phase === 'uploading' ? { ...current, progress } : current,
              ),
          },
        });
        setState({ phase: 'done', progress: 100 });
      } catch (error) {
        setState({ phase: uploadPhaseFromError(error), progress: 0 });
      } finally {
        if (controllerRef.current === controller) controllerRef.current = null;
      }
    },
    [upload],
  );

  const cancel = useCallback(() => controllerRef.current?.abort(), []);

  return { ...state, start, cancel };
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
