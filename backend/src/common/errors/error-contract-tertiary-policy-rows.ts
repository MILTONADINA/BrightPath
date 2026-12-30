/**
 * Feature 88 registration policy lifecycle refusals (J152-J154, J157-J159),
 * bound to their registered class. The emitted codes are unchanged.
 */
import { ErrorCode } from './error-codes';

export const TERTIARY_POLICY_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze({
    TERTIARY_POLICY_AUTHORITY_REFUSED: ErrorCode.OPERATION_NOT_PERMITTED,
    TERTIARY_POLICY_INVALID: ErrorCode.VALIDATION_FAILED,
    TERTIARY_POLICY_CHANGED: ErrorCode.SYNC_CONFLICT,
    TERTIARY_POLICY_INTENT_REUSED: ErrorCode.SYNC_CONFLICT,
    TERTIARY_POLICY_NOT_AVAILABLE: ErrorCode.SYNC_CONFLICT,
  });
