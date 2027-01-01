import { HttpException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * Typed per-item outcome of a batch submission (FR-012). Every item of a batch
 * receives exactly one of these; a batch never answers with one opaque status.
 */
export const SYNC_BATCH_ITEM_STATUSES = [
  'COMMITTED',
  'REJECTED',
  'PENDING',
  'CONFLICTED',
  'INDETERMINATE',
  'UNAUTHORIZED',
  'UNSUPPORTED_VERSION',
  /** FR-013: captured role/school/profile/roster authority no longer holds; no effect. */
  'CHANGED_AUTHORITY',
] as const;

export type SyncBatchItemStatus = (typeof SYNC_BATCH_ITEM_STATUSES)[number];

export interface SyncBatchItemOutcome {
  status: SyncBatchItemStatus;
  /** Stable error code only; never the message, which may name protected data. */
  code?: string;
  /** FR-032: the stored record and its version, when the refusal names them. */
  server_id?: string;
  server_updated_at?: string;
}

/**
 * Maps the outcome of one operation submission to the typed enum. Any error that
 * is not an HTTP/domain refusal (a DB failure, a dropped connection, a 5xx) may
 * already have produced an effect, so it is INDETERMINATE and must be resolved
 * by authenticated status, never retried blindly.
 */
export function classifySyncBatchError(err: unknown): SyncBatchItemOutcome {
  if (err instanceof DomainException) {
    const status =
      classifyByDomainCode(err.code) ?? classifyByHttpStatus(err.getStatus());
    return { status, code: err.code, ...serverVersionOf(err) };
  }
  if (err instanceof HttpException) {
    return { status: classifyByHttpStatus(err.getStatus()) };
  }
  return { status: 'INDETERMINATE' };
}

/** The refusal was built after authorization; only these two keys are copied. */
function serverVersionOf(
  err: DomainException,
): Pick<SyncBatchItemOutcome, 'server_id' | 'server_updated_at'> {
  const { server_id, server_updated_at } = err.details ?? {};
  return typeof server_id === 'string' && typeof server_updated_at === 'string'
    ? { server_id, server_updated_at }
    : {};
}

// An unconfigured replay window reserves nothing: the device keeps the intent.
function classifyByDomainCode(code: ErrorCode): SyncBatchItemStatus | null {
  switch (code) {
    case ErrorCode.SYNC_AUTHORITY_CHANGED:
      return 'CHANGED_AUTHORITY';
    case ErrorCode.SYNC_CONFLICT:
    case ErrorCode.SYNC_BASE_VERSION_STALE:
    case ErrorCode.SYNC_INTENT_CONFLICT:
      return 'CONFLICTED';
    case ErrorCode.SYNC_DEPENDENCY_MISSING:
    case ErrorCode.SYNC_QUEUE_FULL:
    case ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED:
      return 'PENDING';
    case ErrorCode.SYNC_BASE_VERSION_REQUIRED:
      return 'REJECTED';
    case ErrorCode.SYNC_OPERATION_NOT_LISTED:
    case ErrorCode.SYNC_ENVELOPE_REFUSED:
      return 'UNSUPPORTED_VERSION';
    case ErrorCode.SYNC_USER_CONTEXT_MISMATCH:
    case ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH:
      return 'UNAUTHORIZED';
    default:
      return null;
  }
}

function classifyByHttpStatus(status: number): SyncBatchItemStatus {
  if (status === 401 || status === 403) return 'UNAUTHORIZED';
  if (status === 429) return 'PENDING';
  if (status >= 400 && status < 500) return 'REJECTED';
  return 'INDETERMINATE';
}
