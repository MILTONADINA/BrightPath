/**
 * BP-ERROR-CONTRACT-001 rows of the governed LMS records (feature 67 FR-013.c).
 * Every one is a refusal made before any effect; the wire code is registered as
 * sent.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Behaviour = Pick<
  ErrorRegistryEntry,
  'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
>;

const REFUSED: Behaviour = {
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'unavailable',
  disclosure: 'opaque',
};
const CONFLICT: Behaviour = {
  retryability: 'after_user_action',
  reconciliation: 'resolve_conflict',
  client_transition: 'review_conflict',
  disclosure: 'opaque',
};
const INVALID: Behaviour = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'show_field_errors',
  disclosure: 'opaque',
};
const INTENT: Behaviour = {
  retryability: 'never',
  reconciliation: 'read_status_by_intent',
  client_transition: 'check_result',
  disclosure: 'opaque',
};

const row = (code: ErrorCode, behaviour: Behaviour): ErrorRegistryEntry =>
  Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (refused before any effect)`,
    message_key: `error.${code.toLowerCase()}`,
    details: Object.freeze([]),
    ...behaviour,
  });

export const LMS_GOVERNED_ERROR_ROWS: readonly ErrorRegistryEntry[] =
  Object.freeze([
    row(ErrorCode.LMS_GOVERNED_SUPPORT_SESSION, REFUSED),
    row(ErrorCode.LMS_GOVERNED_DRAFTER_NOT_AUTHORISED, REFUSED),
    row(ErrorCode.LMS_GOVERNED_APPROVER_NOT_NAMED, REFUSED),
    row(ErrorCode.LMS_GOVERNED_SELF_APPROVAL_DENIED, REFUSED),
    row(ErrorCode.LMS_GOVERNED_BASE_VERSION_STALE, CONFLICT),
    row(ErrorCode.LMS_GOVERNED_DRAFT_SUPERSEDED, CONFLICT),
    row(ErrorCode.LMS_GOVERNED_NOTHING_IN_FORCE, CONFLICT),
    row(ErrorCode.LMS_GOVERNED_ALREADY_IN_FORCE, CONFLICT),
    row(ErrorCode.LMS_GOVERNED_CONTRIBUTION_NOT_FOUND, INVALID),
    row(ErrorCode.LMS_GOVERNED_INVALID_RECORD, INVALID),
    row(ErrorCode.LMS_GOVERNED_INTENT_CONFLICT, INTENT),
  ]);
