/**
 * SEC-028 / BP-ERROR-CONTRACT-001: inspected auth/control-plane siblings.
 * Keep the prior unregistered recovery binding (never retry, read status,
 * unavailable) while assigning each code its own message key. No authority,
 * HTTP status or disclosure expansion; only the literal safe detail keys at
 * the callback rejection factory are admitted.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

function sibling(
  code: ErrorCode,
  details: readonly string[] = [],
): ErrorRegistryEntry {
  return Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (inspected auth sibling, fail-safe binding)`,
    message_key: `error.${code.toLowerCase()}`,
    details: Object.freeze([...details]),
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  });
}

export const AUTH_SIBLING_ERROR_ROWS: readonly ErrorRegistryEntry[] =
  Object.freeze([
    sibling(ErrorCode.AUTH_CALLBACK_NOT_PUBLISHED, [
      'rejection',
      'publicFallback',
    ]),
    sibling(ErrorCode.AUTH_CALLBACK_UNAUTHENTICATED, [
      'rejection',
      'publicFallback',
    ]),
    sibling(ErrorCode.AUTH_CALLBACK_INPUT_INVALID, [
      'rejection',
      'publicFallback',
      'fields',
    ]),
    sibling(ErrorCode.AUTH_CALLBACK_CORRELATION_MISSING, [
      'rejection',
      'publicFallback',
    ]),
    sibling(ErrorCode.AUTH_CALLBACK_IDEMPOTENCY_MISSING, [
      'rejection',
      'publicFallback',
    ]),
    sibling(ErrorCode.AUTH_CALLBACK_STALE, ['rejection', 'publicFallback']),
    sibling(ErrorCode.ACCESS_OPERATION_UNKNOWN),
    sibling(ErrorCode.ACCESS_OPERATION_NOT_DELEGABLE),
    sibling(ErrorCode.ACCESS_EXIT_NOT_FOUND),
    sibling(ErrorCode.ACCESS_GRANT_STALE_GRANTOR),
    sibling(ErrorCode.ACCESS_GRANT_NOT_NARROWER),
    sibling(ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE),
    sibling(ErrorCode.SECURITY_ROTATION_SELF_APPROVAL),
    sibling(ErrorCode.SECURITY_ROTATION_EXPIRED),
    sibling(ErrorCode.SECURITY_CAPABILITY_DENIED),
    sibling(ErrorCode.SECURITY_STEP_UP_REQUIRED),
    sibling(ErrorCode.SECURITY_EVIDENCE_MISSING),
    sibling(ErrorCode.APPLICATION_FIELD_PROTECTED),
    sibling(ErrorCode.AUTH_IDENTITY_LINK_CONFLICT),
    sibling(ErrorCode.AUTH_IDENTITY_LAST_FACTOR),
  ]);
