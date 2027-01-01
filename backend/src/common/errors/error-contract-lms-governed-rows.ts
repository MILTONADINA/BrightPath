/**
 * BP-ERROR-CONTRACT-001 rows of the governed LMS records (feature 67 FR-013.c).
 * Every one is a refusal made before any effect; the wire code is registered as
 * sent.
 */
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

const row = (
  name: string,
  status: number,
  behaviour: Behaviour,
): ErrorRegistryEntry =>
  Object.freeze({
    code: `LMS.GOVERNED.${name}`,
    status,
    meaning: `LMS.GOVERNED.${name} (refused before any effect)`,
    message_key: `error.lms.governed.${name.toLowerCase()}`,
    details: Object.freeze([]),
    ...behaviour,
  });

export const LMS_GOVERNED_ERROR_ROWS: readonly ErrorRegistryEntry[] =
  Object.freeze([
    row('SUPPORT_SESSION', 403, REFUSED),
    row('DRAFTER_NOT_AUTHORISED', 403, REFUSED),
    row('APPROVER_NOT_NAMED', 403, REFUSED),
    row('SELF_APPROVAL_DENIED', 403, REFUSED),
    row('BASE_VERSION_STALE', 409, CONFLICT),
    row('DRAFT_SUPERSEDED', 409, CONFLICT),
    row('NOTHING_IN_FORCE', 409, CONFLICT),
    row('ALREADY_IN_FORCE', 409, CONFLICT),
    row('CONTRIBUTION_NOT_FOUND', 409, INVALID),
    row('INVALID_RECORD', 409, INVALID),
    row('INTENT_CONFLICT', 409, INTENT),
  ]);
