/**
 * Feature 15 honest upload states (Screen Requirements: File upload).
 *
 * Reserved -> Uploading -> Checking -> Ready | Rejected | Expired.
 * "Checking" is the QUARANTINED server state: bytes arrived but no conclusive
 * scan exists, so it is NEVER shown as attached and nothing is previewed
 * (FR-012, BP-BLUEPRINT-0325-R01-AC-001). Ready is only ever set from an
 * explicit conclusive USABLE outcome supplied by the host, never inferred
 * from a successful transfer or confirmation.
 *
 * The state holds no capability, URL, token or header (FR-007).
 */
import {
  durableUploadErrorCode,
  durableUploadErrorStatus,
  DurableUploadTransferError,
} from './durableFileUploadApi';

export type DurableUploadPhase =
  | 'idle'
  | 'reserved'
  | 'uploading'
  | 'checking'
  | 'ready'
  | 'rejected'
  | 'expired'
  | 'failed';

export interface DurableUploadState {
  phase: DurableUploadPhase;
  fileName: string | null;
  /** Opaque reservation reference only; never the capability. */
  reservationRef: string | null;
  fileId: string | null;
  /** Action-oriented copy for rejected/expired/failed. */
  message: string | null;
}

export const INITIAL_DURABLE_UPLOAD_STATE: DurableUploadState = Object.freeze({
  phase: 'idle',
  fileName: null,
  reservationRef: null,
  fileId: null,
  message: null,
}) as DurableUploadState;

/** Visible label for each phase (never color-only; always text). */
export const DURABLE_UPLOAD_LABELS: Readonly<Record<DurableUploadPhase, string>> = {
  idle: 'No file selected',
  reserved: 'Reserved',
  uploading: 'Uploading',
  checking: 'Checking',
  ready: 'Ready',
  rejected: 'Rejected',
  expired: 'Expired',
  failed: 'Not uploaded',
};

/** Live-region announcement for each phase. */
export function announcementFor(state: DurableUploadState): string {
  const name = state.fileName ?? 'file';
  switch (state.phase) {
    case 'idle':
      return '';
    case 'reserved':
      return `${name}: space reserved, starting upload.`;
    case 'uploading':
      return `${name}: uploading.`;
    case 'checking':
      return `${name}: uploaded and being checked. It is not attached yet.`;
    case 'ready':
      return `${name}: checked and ready.`;
    default:
      return `${name}: ${DURABLE_UPLOAD_LABELS[state.phase]}. ${state.message ?? ''}`.trim();
  }
}

/** True only when the host supplied a conclusive USABLE outcome. */
export function isAttachable(state: DurableUploadState): boolean {
  return state.phase === 'ready' && state.fileId !== null;
}

/** True while the flow is running; the picker is locked. */
export function isBusy(phase: DurableUploadPhase): boolean {
  return phase === 'reserved' || phase === 'uploading';
}

const REJECTED_COPY: Readonly<Record<string, string>> = {
  'FILE.TYPE_NOT_ALLOWED': 'This file type is not accepted for this purpose. Choose a file in an accepted format.',
  'FILE.SIZE_EXCEEDED': 'This file is too large for this purpose. Choose a smaller file.',
  'FILE.PURPOSE.NOT_ALLOWED': 'This purpose does not accept uploads. Ask your administrator which purpose to use.',
  'FILE.QUOTA.EXCEEDED': 'Your school has reached its file storage limit. Ask your administrator to free space, then try again.',
  'FILE.PATH.REJECTED': 'The upload request was refused. Reload the page and choose the file again.',
  'FILE.DIGEST.CONFLICT': 'The uploaded file did not match the file you chose. Choose the file again.',
  'OPERATION.NOT_PERMITTED': 'You do not have permission to upload files here. Ask your administrator for access.',
  'RELEASE.OPERATION.DISABLED': 'File uploads are not available yet.',
};

const EXPIRED_CODES = new Set(['FILE.RESERVATION.INVALID', 'FILE.STATE.CONFLICT']);

/** Map a failure to an honest terminal state with what-to-do copy. */
export function stateFromError(
  previous: DurableUploadState,
  error: unknown,
): DurableUploadState {
  const base = { ...previous, fileId: null };
  if (error instanceof DurableUploadTransferError) {
    return {
      ...base,
      phase: 'failed',
      message: 'The upload did not finish. Check your connection, then choose Try again.',
    };
  }
  const code = durableUploadErrorCode(error);
  if (code !== null && EXPIRED_CODES.has(code)) {
    return {
      ...base,
      phase: 'expired',
      reservationRef: null,
      message: 'This upload expired before it finished. Choose the file again to start a new upload.',
    };
  }
  if (code !== null && REJECTED_COPY[code]) {
    return { ...base, phase: 'rejected', reservationRef: null, message: REJECTED_COPY[code] };
  }
  const status = durableUploadErrorStatus(error);
  if (status === 400) {
    return {
      ...base,
      phase: 'rejected',
      reservationRef: null,
      message: 'This file cannot be accepted. Check its type and size, then choose another file.',
    };
  }
  if (status === 429) {
    return { ...base, phase: 'failed', message: 'Too many uploads at once. Wait a minute, then choose Try again.' };
  }
  return {
    ...base,
    phase: 'failed',
    message: 'The upload could not be completed. Check your connection, then choose Try again.',
  };
}

/** Apply a conclusive scan outcome supplied by the host for this file only. */
export function applyConclusiveOutcome(
  state: DurableUploadState,
  fileId: string,
  outcome: 'USABLE' | 'REJECTED' | 'EXPIRED',
): DurableUploadState {
  if (state.phase !== 'checking' || state.fileId !== fileId) return state;
  if (outcome === 'USABLE') return { ...state, phase: 'ready', message: null };
  if (outcome === 'EXPIRED') {
    return {
      ...state,
      phase: 'expired',
      fileId: null,
      message: 'This upload expired before it was checked. Choose the file again.',
    };
  }
  return {
    ...state,
    phase: 'rejected',
    fileId: null,
    message: 'This file did not pass the safety check and was not attached. Choose a different file.',
  };
}
