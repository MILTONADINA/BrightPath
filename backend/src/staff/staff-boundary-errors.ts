import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * feature-17 staff boundary error codes (US-17.2 / FR-003 / FR-011 / FR-013).
 *
 * The codes and their HTTP statuses live in the shared `ErrorCode` enum and
 * `ERROR_STATUS_MAP`; this file only gives the staff call sites short names.
 */
export const StaffBoundaryErrorCode = {
  /** A staff mutation was sent without its declared Idempotency-Key. */
  IDEMPOTENCY_KEY_REQUIRED: ErrorCode.STAFF_IDEMPOTENCY_KEY_REQUIRED,
  /** The key is not a UUID, or the body intent_id names a different intent. */
  IDEMPOTENCY_KEY_INVALID: ErrorCode.STAFF_IDEMPOTENCY_KEY_INVALID,
  /** DELETE /staff/:id without the exit instant and reason. */
  EXIT_REQUEST_REQUIRED: ErrorCode.EMPLOYMENT_EXIT_REQUEST_REQUIRED,
  /** The staff row has no active employment relationship to exit. */
  EXIT_EMPLOYMENT_REQUIRED: ErrorCode.EMPLOYMENT_EXIT_EMPLOYMENT_REQUIRED,
  /** No employer/jurisdiction/contract profile supplies this entitlement. */
  LEAVE_ENTITLEMENT_SOURCE_MISSING: ErrorCode.LEAVE_ENTITLEMENT_SOURCE_MISSING,
} as const;

export type StaffBoundaryErrorCodeValue =
  (typeof StaffBoundaryErrorCode)[keyof typeof StaffBoundaryErrorCode];

/** DomainException with a staff boundary code; opaque identifiers only. */
export class StaffBoundaryException extends DomainException {
  constructor(
    code: StaffBoundaryErrorCodeValue,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(code, message, details);
  }
}
