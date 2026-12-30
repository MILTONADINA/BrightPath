import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';

/**
 * Feature 26 FR-010 / FR-012 / FR-013 (BP-FILE-TRANSFER-001) storage transfer codes.
 *
 * The canonical codes live in `common/errors/error-codes.ts` (`ErrorCode` +
 * `ERROR_STATUS_MAP`). This file keeps a narrow storage-scoped alias so the
 * storage helpers and specs name only the codes they may raise.
 */
export const StorageTransferErrorCode = Object.freeze({
  /** The legacy client-path multipart upload route is disabled (deny by default). */
  LEGACY_UPLOAD_DISABLED: ErrorCode.STORAGE_TRANSFER_LEGACY_UPLOAD_DISABLED,
  /** A client-submitted object path differs from the reservation's server path. */
  CLIENT_PATH_REFUSED: ErrorCode.STORAGE_TRANSFER_CLIENT_PATH_REFUSED,
  /** No active reservation is bound to this caller and tenant (indistinguishable from absent). */
  RESERVATION_NOT_FOUND: ErrorCode.STORAGE_TRANSFER_RESERVATION_NOT_FOUND,
  /** Business metadata or a client queue payload carries an authority-bearing URL. */
  AUTHORITY_URL_REFUSED: ErrorCode.STORAGE_TRANSFER_AUTHORITY_URL_REFUSED,
  /** A proxy boundary revalidation failed; the stream stops before the next boundary. */
  PROXY_BOUNDARY_DENIED: ErrorCode.STORAGE_PROXY_BOUNDARY_DENIED,
} as const);

export type StorageTransferErrorCode =
  (typeof StorageTransferErrorCode)[keyof typeof StorageTransferErrorCode];

export const STORAGE_TRANSFER_ERROR_STATUS: Readonly<
  Record<StorageTransferErrorCode, number>
> = Object.freeze(
  Object.fromEntries(
    Object.values(StorageTransferErrorCode).map((c) => [
      c,
      ERROR_STATUS_MAP[c],
    ]),
  ) as Record<StorageTransferErrorCode, number>,
);

/**
 * Typed storage-transfer refusal (a DomainException). `details` never carries
 * an object path, URL, token or other protected identifier (CLAUDE.md rule 8).
 */
export class StorageTransferException extends DomainException {
  constructor(
    code: StorageTransferErrorCode,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(code, message, details);
  }
}
