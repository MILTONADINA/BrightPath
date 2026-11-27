/**
 * Feature 26 FR-013 (BP-FILE-TRANSFER-001).
 *
 * Object, caller or scope swap, byte/range mismatch, interruption, process
 * restart, capability replay or expiry and provider loss NEVER widen access
 * or imply confirmation. The only state that may persist across any of them
 * is a non-authorizing checkpoint: an opaque reservation reference plus an
 * acknowledged offset — no URL, no token, no bucket path. Reacquiring a
 * capability requires a fresh NestJS decision under CURRENT authority
 * (BP-FILE-CAPABILITY-CUSTODY-001); a held, replayed or expired capability is
 * never evidence of authority.
 */
import { UploadCheckpoint } from './file-custody-state';
import {
  AuthorityComparison,
  CurrentFileAuthorityResolver,
  FileAuthorityBinding,
  compareFileAuthority,
} from './file-proxy-revalidation.policy';

/** Opaque server reference: no ':', '/', '?', '.', '=' so it cannot be a URL, path or JWS. */
const OPAQUE_REF = /^[A-Za-z0-9_-]{8,128}$/;

/** The only persistable transfer state. */
export type TransferCheckpoint = Readonly<UploadCheckpoint>;

export type CheckpointVerdict =
  | { ok: true; checkpoint: TransferCheckpoint }
  | { ok: false; reason: 'NOT_OPAQUE_REFERENCE' | 'INVALID_OFFSET' };

/**
 * Build the persistable checkpoint by allowlist. Any other field the caller
 * passes (url, token, path, capability, headers, ...) is dropped, and a
 * reference that is not opaque is refused rather than sanitised.
 */
export function toPersistableCheckpoint(input: {
  reservationRef: unknown;
  acknowledgedOffset: unknown;
  totalBytes: unknown;
}): CheckpointVerdict {
  const { reservationRef, acknowledgedOffset, totalBytes } = input;
  if (typeof reservationRef !== 'string' || !OPAQUE_REF.test(reservationRef)) {
    return { ok: false, reason: 'NOT_OPAQUE_REFERENCE' };
  }
  if (
    !Number.isSafeInteger(acknowledgedOffset) ||
    !Number.isSafeInteger(totalBytes) ||
    (acknowledgedOffset as number) < 0 ||
    (totalBytes as number) <= 0 ||
    (acknowledgedOffset as number) > (totalBytes as number)
  ) {
    return { ok: false, reason: 'INVALID_OFFSET' };
  }
  return {
    ok: true,
    checkpoint: Object.freeze({
      reservationRef,
      acknowledgedOffset: acknowledgedOffset as number,
      totalBytes: totalBytes as number,
    }),
  };
}

/** What the reservation bound the transfer to. */
export interface TransferBinding {
  authority: FileAuthorityBinding;
  operation: 'UPLOAD' | 'DOWNLOAD';
  expectedBytes: number;
}

/** One transfer request (or chunk) as observed by the server. */
export interface TransferRequest {
  principalId: string;
  tenantId: string;
  schoolId: string;
  purpose: string;
  objectKey: string;
  operation: 'UPLOAD' | 'DOWNLOAD' | 'LIST';
  offset: number;
  length: number;
}

export type TransferAnomaly =
  | 'OBJECT_SWAPPED'
  | 'CALLER_SWAPPED'
  | 'SCOPE_SWAPPED'
  | 'PURPOSE_CHANGED'
  | 'OPERATION_NOT_BOUND'
  | 'BYTE_MISMATCH'
  | 'RANGE_MISMATCH'
  | 'INTERRUPTED'
  | 'PROCESS_RESTARTED'
  | 'CAPABILITY_REPLAYED'
  | 'CAPABILITY_EXPIRED'
  | 'PROVIDER_OBJECT_LOST';

/**
 * Check a request against its binding. Listing is never bound: an issued byte
 * capability can never enumerate storage (BP-BLUEPRINT-0010-R0x-AC-001).
 */
export function checkTransferRequest(
  binding: TransferBinding,
  checkpoint: TransferCheckpoint,
  request: TransferRequest,
): TransferAnomaly[] {
  const a = binding.authority;
  const anomalies: TransferAnomaly[] = [];
  if (request.operation !== binding.operation)
    anomalies.push('OPERATION_NOT_BOUND');
  if (request.objectKey !== a.objectKey) anomalies.push('OBJECT_SWAPPED');
  if (request.principalId !== a.principalId) anomalies.push('CALLER_SWAPPED');
  if (request.tenantId !== a.tenantId || request.schoolId !== a.schoolId) {
    anomalies.push('SCOPE_SWAPPED');
  }
  if (request.purpose !== a.purpose) anomalies.push('PURPOSE_CHANGED');
  if (
    !Number.isSafeInteger(request.offset) ||
    !Number.isSafeInteger(request.length) ||
    request.length <= 0 ||
    request.offset + request.length > binding.expectedBytes
  ) {
    anomalies.push('BYTE_MISMATCH');
  } else if (
    binding.operation === 'UPLOAD' &&
    request.offset !== checkpoint.acknowledgedOffset
  ) {
    // An upload continues only from the server-acknowledged offset.
    anomalies.push('RANGE_MISMATCH');
  }
  return anomalies;
}

export interface AnomalyOutcome {
  /** Always false: no anomaly ever widens access. */
  accessWidened: false;
  /** Always false: no anomaly implies the object is confirmed. */
  confirmationImplied: false;
  /** The current capability, if any, must be discarded and never reused. */
  discardCapability: true;
  /** The request that exposed the anomaly is refused. */
  refuseRequest: boolean;
  /** What may persist afterwards (non-authorizing only), or null. */
  persist: TransferCheckpoint | null;
  next:
    | 'DENY'
    | 'REACQUIRE_UNDER_CURRENT_AUTHORITY'
    | 'RESTART_FROM_ZERO_UNDER_CURRENT_AUTHORITY';
}

const SWAP_ANOMALIES: ReadonlySet<TransferAnomaly> = new Set<TransferAnomaly>([
  'OBJECT_SWAPPED',
  'CALLER_SWAPPED',
  'SCOPE_SWAPPED',
  'PURPOSE_CHANGED',
  'OPERATION_NOT_BOUND',
]);

/**
 * Decide the outcome of an anomaly. The bound checkpoint is retained
 * unchanged (never advanced) except after provider loss, where the bytes it
 * acknowledged no longer exist so the offset resets to zero.
 */
export function decideTransferAnomaly(
  anomaly: TransferAnomaly,
  checkpoint: TransferCheckpoint,
): AnomalyOutcome {
  const base = {
    accessWidened: false as const,
    confirmationImplied: false as const,
    discardCapability: true as const,
  };
  if (SWAP_ANOMALIES.has(anomaly)) {
    // The swapped request is refused; the original reservation is untouched
    // but cannot be continued by the swapping party.
    return { ...base, refuseRequest: true, persist: checkpoint, next: 'DENY' };
  }
  if (anomaly === 'PROVIDER_OBJECT_LOST') {
    return {
      ...base,
      refuseRequest: true,
      persist: Object.freeze({ ...checkpoint, acknowledgedOffset: 0 }),
      next: 'RESTART_FROM_ZERO_UNDER_CURRENT_AUTHORITY',
    };
  }
  const refuseRequest =
    anomaly === 'BYTE_MISMATCH' ||
    anomaly === 'RANGE_MISMATCH' ||
    anomaly === 'CAPABILITY_REPLAYED' ||
    anomaly === 'CAPABILITY_EXPIRED';
  return {
    ...base,
    refuseRequest,
    persist: checkpoint,
    next: 'REACQUIRE_UNDER_CURRENT_AUTHORITY',
  };
}

/**
 * Advance the checkpoint only on a server acknowledgement of exactly the next
 * contiguous range. A client claim never advances it.
 */
export function acknowledgeRange(
  checkpoint: TransferCheckpoint,
  range: { offset: number; length: number; serverAcknowledged: boolean },
):
  | { ok: true; checkpoint: TransferCheckpoint }
  | { ok: false; anomaly: 'RANGE_MISMATCH' } {
  if (
    !range.serverAcknowledged ||
    range.offset !== checkpoint.acknowledgedOffset ||
    !Number.isSafeInteger(range.length) ||
    range.length <= 0 ||
    range.offset + range.length > checkpoint.totalBytes
  ) {
    return { ok: false, anomaly: 'RANGE_MISMATCH' };
  }
  return {
    ok: true,
    checkpoint: Object.freeze({
      ...checkpoint,
      acknowledgedOffset: range.offset + range.length,
    }),
  };
}

/**
 * A complete checkpoint makes the object ELIGIBLE to ask NestJS for
 * confirmation; it never is confirmation. Confirmation itself lands only in
 * quarantine (FR-014, file-custody-state.ts) after the server verifies the
 * stored object's exact size and digest.
 */
export function eligibleToRequestConfirmation(
  checkpoint: TransferCheckpoint,
  binding: TransferBinding,
  observed: { sizeBytes: number | null; digestMatches: boolean | null },
): boolean {
  return (
    checkpoint.acknowledgedOffset === checkpoint.totalBytes &&
    checkpoint.totalBytes === binding.expectedBytes &&
    observed.sizeBytes === binding.expectedBytes &&
    observed.digestMatches === true
  );
}

export type ReacquisitionDecision =
  | { reacquire: true; resumeOffset: number; checkpoint: TransferCheckpoint }
  | {
      reacquire: false;
      reason:
        | 'REVOKED'
        | 'MISMATCH'
        | 'AUTHORITY_UNAVAILABLE'
        | 'CHECKPOINT_NOT_BOUND';
    };

/**
 * BP-FILE-CAPABILITY-CUSTODY-001: after interruption, restart, replay or
 * expiry a NEW capability may be issued only when current authority matches
 * the reservation on every dimension. The resume offset is the server's
 * acknowledged offset, capped by the checkpoint (never a client claim).
 */
export async function decideCapabilityReacquisition(
  binding: TransferBinding,
  checkpoint: TransferCheckpoint,
  boundReservationRef: string,
  serverAcknowledgedOffset: number | null,
  resolveCurrent: CurrentFileAuthorityResolver,
): Promise<ReacquisitionDecision> {
  if (checkpoint.reservationRef !== boundReservationRef) {
    return { reacquire: false, reason: 'CHECKPOINT_NOT_BOUND' };
  }
  let cmp: AuthorityComparison;
  try {
    cmp = compareFileAuthority(
      binding.authority,
      await resolveCurrent(binding.authority),
    );
  } catch {
    return { reacquire: false, reason: 'AUTHORITY_UNAVAILABLE' };
  }
  if (!cmp.ok) return { reacquire: false, reason: cmp.reason };
  const server = serverAcknowledgedOffset ?? 0;
  const resumeOffset = Math.max(
    0,
    Math.min(checkpoint.acknowledgedOffset, server),
  );
  return {
    reacquire: true,
    resumeOffset,
    checkpoint: Object.freeze({
      ...checkpoint,
      acknowledgedOffset: resumeOffset,
    }),
  };
}
