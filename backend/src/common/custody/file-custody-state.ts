/**
 * Feature 26 FR-014 / FR-015 (BP-FILE-TRANSFER-001).
 *
 * File object state machine. Exact bytes confirm only to quarantine; a scan
 * decides; usable files need a new attachment authorization. There is no
 * RESERVED->USABLE or QUARANTINED->ATTACHED shortcut. Abandoned or rejected
 * objects enter declared cleanup; active references or a legal hold deny
 * purge.
 */

export enum FileCustodyState {
  RESERVED = 'RESERVED',
  CONFIRMED = 'CONFIRMED',
  QUARANTINED = 'QUARANTINED',
  USABLE = 'USABLE',
  ATTACHED = 'ATTACHED',
  REJECTED = 'REJECTED',
  CLEANUP = 'CLEANUP',
  PURGED = 'PURGED',
}

export type FileCustodyEvent =
  | 'BYTES_CONFIRMED'
  | 'ENTER_QUARANTINE'
  | 'SCAN_PASSED'
  | 'SCAN_FAILED'
  | 'ATTACHMENT_AUTHORIZED'
  | 'RESERVATION_ABANDONED'
  | 'BEGIN_CLEANUP'
  | 'PURGE_COMPLETED';

const TRANSITIONS: Record<
  FileCustodyState,
  Partial<Record<FileCustodyEvent, FileCustodyState>>
> = {
  [FileCustodyState.RESERVED]: {
    BYTES_CONFIRMED: FileCustodyState.CONFIRMED,
    RESERVATION_ABANDONED: FileCustodyState.CLEANUP,
  },
  [FileCustodyState.CONFIRMED]: {
    ENTER_QUARANTINE: FileCustodyState.QUARANTINED,
  },
  [FileCustodyState.QUARANTINED]: {
    SCAN_PASSED: FileCustodyState.USABLE,
    SCAN_FAILED: FileCustodyState.REJECTED,
  },
  [FileCustodyState.USABLE]: {
    ATTACHMENT_AUTHORIZED: FileCustodyState.ATTACHED,
  },
  [FileCustodyState.ATTACHED]: {},
  [FileCustodyState.REJECTED]: {
    BEGIN_CLEANUP: FileCustodyState.CLEANUP,
  },
  [FileCustodyState.CLEANUP]: {
    PURGE_COMPLETED: FileCustodyState.PURGED,
  },
  [FileCustodyState.PURGED]: {},
};

export type TransitionResult =
  | { ok: true; state: FileCustodyState }
  | { ok: false; reason: 'ILLEGAL_TRANSITION' };

export function transitionFile(
  from: FileCustodyState,
  event: FileCustodyEvent,
): TransitionResult {
  const to = TRANSITIONS[from]?.[event];
  return to
    ? { ok: true, state: to }
    : { ok: false, reason: 'ILLEGAL_TRANSITION' };
}

/** Bytes are servable only from USABLE/ATTACHED; never from a failed scan. */
export function isServable(state: FileCustodyState): boolean {
  return (
    state === FileCustodyState.USABLE || state === FileCustodyState.ATTACHED
  );
}

export interface PurgeContext {
  state: FileCustodyState;
  activeReferenceCount: number;
  legalHold: boolean;
  /** Exact object identity the worker was asked to purge. */
  expectedObjectKey: string;
  expectedObjectVersion: string;
  /** Identity read back from the record at purge time. */
  currentObjectKey: string;
  currentObjectVersion: string;
}

export type PurgeDecision =
  | { purge: true }
  | {
      purge: false;
      reason:
        | 'NOT_IN_CLEANUP'
        | 'ACTIVE_REFERENCES'
        | 'LEGAL_HOLD'
        | 'OBJECT_CHANGED';
    };

/**
 * FR-015: decide a purge. Duplicate workers and lost provider responses
 * reconcile the same exact object; a changed key/version means another object
 * now lives there and must not be deleted.
 */
export function decidePurge(ctx: PurgeContext): PurgeDecision {
  if (ctx.legalHold) return { purge: false, reason: 'LEGAL_HOLD' };
  if (ctx.activeReferenceCount > 0)
    return { purge: false, reason: 'ACTIVE_REFERENCES' };
  if (ctx.state !== FileCustodyState.CLEANUP)
    return { purge: false, reason: 'NOT_IN_CLEANUP' };
  if (
    ctx.currentObjectKey !== ctx.expectedObjectKey ||
    ctx.currentObjectVersion !== ctx.expectedObjectVersion
  ) {
    return { purge: false, reason: 'OBJECT_CHANGED' };
  }
  return { purge: true };
}

/**
 * A provider "not found" on delete after a lost response is success for the
 * same exact object (already purged), never a reason to retry elsewhere.
 */
export function reconcileLostDeleteResponse(
  providerResult: 'DELETED' | 'NOT_FOUND' | 'ERROR',
): 'PURGED' | 'RETRY' {
  return providerResult === 'ERROR' ? 'RETRY' : 'PURGED';
}

/** FR-014: resumability needs an acknowledged offset, not a single PUT. */
export interface UploadCheckpoint {
  /** Non-authorizing: object reference and acknowledged offset only. */
  reservationRef: string;
  acknowledgedOffset: number;
  totalBytes: number;
}

export function resumeFrom(
  checkpoint: UploadCheckpoint | null,
  serverAcknowledgedOffset: number | null,
): { resumable: boolean; offset: number } {
  if (!checkpoint || serverAcknowledgedOffset === null) {
    return { resumable: false, offset: 0 };
  }
  // The server's acknowledgement is authoritative; a client offset beyond it
  // is never trusted.
  const offset = Math.min(
    checkpoint.acknowledgedOffset,
    serverAcknowledgedOffset,
  );
  if (offset < 0 || offset > checkpoint.totalBytes)
    return { resumable: false, offset: 0 };
  return { resumable: true, offset };
}
