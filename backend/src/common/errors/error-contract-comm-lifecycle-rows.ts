/**
 * Registry rows of the audience and quiet-hours lifecycle refusals
 * (features/feature-09). They join the one registry in
 * error-contract.registry.ts. Code names are WORKING LABEL until feature 53
 * registers them with the operations' admission.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type Handling = Pick<
  ErrorRegistryEntry,
  'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
>;

const FORBIDDEN: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'access_removed',
  disclosure: 'opaque',
};
const CONFLICT: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'resolve_conflict',
  client_transition: 'review_conflict',
  disclosure: 'opaque',
};
const MISSING: Handling = {
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'unavailable',
  disclosure: 'non_disclosing',
};
const INPUT: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'show_field_errors',
  disclosure: 'safe_fields_only',
};

const row = (
  code: ErrorCode,
  handling: Handling,
  meaning: string,
): ErrorRegistryEntry =>
  Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning,
    message_key: `error.${code.toLowerCase()}`,
    details: [],
    ...handling,
  });

export const COMM_LIFECYCLE_ERROR_ROWS: readonly ErrorRegistryEntry[] = [
  row(
    ErrorCode.COMM_APPROVAL_APPROVER_REQUIRED,
    FORBIDDEN,
    'No person the school named may approve this; invite a person and name them as an approver',
  ),
  row(
    ErrorCode.COMM_APPROVAL_SELF_REFUSED,
    FORBIDDEN,
    'The drafter may not approve their own draft; another named approver must',
  ),
  row(
    ErrorCode.COMM_LIFECYCLE_INTENT_REUSED,
    CONFLICT,
    'This intent is already bound to different request content',
  ),
  row(
    ErrorCode.COMM_LIFECYCLE_VERSION_CONFLICT,
    CONFLICT,
    'Another version was written first; read the current one and draft again',
  ),
  row(
    ErrorCode.COMM_LIFECYCLE_SCHOOL_NOT_AVAILABLE,
    MISSING,
    'The school is not available to this caller',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_MEMBER_NOT_AVAILABLE,
    INPUT,
    'An audience member is not a current recipient for this school and purpose',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE,
    INPUT,
    'The conversation is not available for this audience',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_LOCALE_NOT_ACTIVATED,
    INPUT,
    'The language is not activated for this school',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_NOT_IN_FORCE,
    CONFLICT,
    'The audience version to supersede is no longer in force',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_DRAFT_NOT_FOUND,
    MISSING,
    'No such audience draft for this school',
  ),
  row(
    ErrorCode.COMM_AUDIENCE_ALREADY_PUBLISHED,
    CONFLICT,
    'This draft is already published',
  ),
  row(
    ErrorCode.COMM_QUIET_HOURS_INVALID,
    INPUT,
    'The quiet-hours window or its effective period is not valid',
  ),
  row(
    ErrorCode.COMM_QUIET_HOURS_DRAFT_NOT_FOUND,
    MISSING,
    'No such quiet-hours draft for this school',
  ),
  row(
    ErrorCode.COMM_QUIET_HOURS_ALREADY_SIGNED,
    CONFLICT,
    'This draft is already signed',
  ),
  row(
    ErrorCode.COMM_QUIET_HOURS_STALE_VERSION,
    CONFLICT,
    'A newer quiet-hours version is already signed',
  ),
];
