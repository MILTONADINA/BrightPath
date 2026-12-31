/**
 * BP-ERROR-CONTRACT-001: the refusals of the wave-b features (governed
 * security records, operation evidence publication, report-card delivery).
 * Each binding names what the caller may do next. Only the security version
 * refusals carry details, and only the keys their screen acts on.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Behaviour = Pick<
  ErrorRegistryEntry,
  | 'retryability'
  | 'reconciliation'
  | 'client_transition'
  | 'disclosure'
  | 'details'
>;

/** Authority the caller does not hold, or a source that does not exist. */
const UNAVAILABLE: Behaviour = {
  details: [],
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'unavailable',
  disclosure: 'opaque',
};
/** The record moved; reload, then decide again. */
const CONFLICT: Behaviour = {
  details: [],
  retryability: 'after_user_action',
  reconciliation: 'resolve_conflict',
  client_transition: 'review_conflict',
  disclosure: 'opaque',
};
const INVALID: Behaviour = {
  details: [],
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'show_field_errors',
  disclosure: 'opaque',
};
const VERSION_DETAILS = [
  'family',
  'next_step',
  'weakened_settings',
  'errors',
  'field',
  'count',
] as const;
const withDetails = (behaviour: Behaviour): Behaviour => ({
  ...behaviour,
  details: VERSION_DETAILS,
  disclosure: 'safe_fields_only',
});

function row(code: ErrorCode, behaviour: Behaviour): ErrorRegistryEntry {
  return Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (wave-b refusal; nothing was changed by it)`,
    message_key: `error.${code.toLowerCase()}`,
    ...behaviour,
    details: Object.freeze([...behaviour.details]),
  });
}

const rows = (
  behaviour: Behaviour,
  ...codes: ErrorCode[]
): ErrorRegistryEntry[] => codes.map((code) => row(code, behaviour));

export const WAVE_B_ERROR_ROWS: readonly ErrorRegistryEntry[] = Object.freeze([
  ...rows(
    withDetails(UNAVAILABLE),
    ErrorCode.SECURITY_VERSION_APPROVER_REQUIRED,
    ErrorCode.SECURITY_VERSION_SELF_APPROVAL,
    ErrorCode.SECURITY_VERSION_OPERATOR_REQUIRED,
  ),
  ...rows(
    withDetails(CONFLICT),
    ErrorCode.SECURITY_VERSION_STALE,
    ErrorCode.SECURITY_VERSION_ALREADY_PUBLISHED,
    ErrorCode.SECURITY_VERSION_WEAKENING_UNACKNOWLEDGED,
  ),
  ...rows(withDetails(INVALID), ErrorCode.SECURITY_VERSION_INVALID),
  ...rows(
    UNAVAILABLE,
    ErrorCode.SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE,
    ErrorCode.SECURITY_LIFECYCLE_AUTHORITY_REQUIRED,
    ErrorCode.SECURITY_LIFECYCLE_SELF_DECISION,
    ErrorCode.SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED,
    ErrorCode.SECURITY_ROUND_APPROVER_NOT_AVAILABLE,
    ErrorCode.SECURITY_ROUND_APPROVER_REQUIRED,
    ErrorCode.SECURITY_ROUND_APPROVER_NOT_NAMED,
    ErrorCode.OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE,
    ErrorCode.OPERATION_EVIDENCE_COLLECTOR_REQUIRED,
    ErrorCode.OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED,
    ErrorCode.REPORT_CARD_DELIVERY_SELF_APPROVAL,
    ErrorCode.REPORT_CARD_DELIVERY_APPROVER_REQUIRED,
    ErrorCode.REPORT_CARD_DELIVERY_CONFIRMATION_NOT_AVAILABLE,
    ErrorCode.REPORT_CARD_DELIVERY_POLICY_NOT_AVAILABLE,
  ),
  ...rows(
    CONFLICT,
    ErrorCode.SECURITY_LIFECYCLE_STALE_OR_REUSED,
    ErrorCode.OPERATION_EVIDENCE_STALE_OR_REUSED,
    ErrorCode.REPORT_CARD_DELIVERY_INTENT_CONFLICT,
    ErrorCode.REPORT_CARD_DELIVERY_POLICY_CHANGED,
    ErrorCode.REPORT_CARD_DELIVERY_ISSUE_NOT_CURRENT,
    ErrorCode.REPORT_CARD_DELIVERY_OBSERVATION_SUPERSEDED,
  ),
  ...rows(
    INVALID,
    ErrorCode.SECURITY_LIFECYCLE_INVALID,
    ErrorCode.OPERATION_EVIDENCE_INVALID,
    ErrorCode.OPERATION_EVIDENCE_ARTIFACT_MISMATCH,
    ErrorCode.OPERATION_EVIDENCE_RESULT_FAILED,
    ErrorCode.OPERATION_EVIDENCE_RESULT_INVALID,
    ErrorCode.REPORT_CARD_DELIVERY_CHANNEL_NOT_APPROVED,
    ErrorCode.REPORT_CARD_DELIVERY_EVIDENCE_REQUIRED,
    ErrorCode.REPORT_CARD_DELIVERY_POLICY_INVALID,
    ErrorCode.REPORT_CARD_DELIVERY_OBSERVATION_INVALID,
    ErrorCode.REPORT_CARD_DELIVERY_CLOCK_INVALID,
  ),
  // "A concurrent decision committed": the same intent is replayed.
  ...rows(
    {
      details: [],
      retryability: 'with_backoff',
      reconciliation: 'replay_same_intent',
      client_transition: 'retry_later',
      disclosure: 'opaque',
    },
    ErrorCode.REPORT_CARD_DELIVERY_RETRY,
  ),
]);
