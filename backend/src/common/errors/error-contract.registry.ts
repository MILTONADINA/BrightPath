/**
 * BP-ERROR-CONTRACT-001 (feature 25, FR-001/FR-002/FR-004) - the ONE error
 * registry. Every failure class the API emits binds here: HTTP status, stable
 * namespaced code, localization message key, the allowlist of typed safe
 * details, retryability, reconciliation instruction, client state transition
 * and the identity/existence-disclosure policy.
 *
 * It is published through the generated OpenAPI (dto/native-offline-journeys
 * .dto.ts) and stamped on every error envelope by HttpExceptionFilter, so the
 * TypeScript and Dart clients read `client_transition` from the envelope and
 * never keep a hand-written second table.
 *
 * Rollout step 1 (spec "Rollout, Migration & Feature Flags"): the registry is
 * published BESIDE the current filter shape. Codes the platform emits today in
 * legacy (SCREAMING_SNAKE / bare HTTP) form are bound through
 * LEGACY_CODE_ALIASES to their registered entry; the emitted `code` is not
 * renamed in this step. Codes are additive: never reused or removed within an
 * envelope major.
 *
 * Code names marked WORKING LABEL are LB-11 working labels in the
 * DOMAIN.CATEGORY.SPECIFIC form; feature 53 owns their final registration
 * when the operation is admitted (decision LB-11).
 *
 * The rows for every code reachable from the FIRST_SCHOOL_PORTAL_V1 operations
 * live in error-contract-v1-rows.ts and join this one registry below.
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import { APPROVER_LEGACY_ALIASES } from './error-contract-approver-rows';
import { AUTH_SIBLING_ERROR_ROWS } from './error-contract-auth-sibling-rows';
import { LMS_GOVERNED_ERROR_ROWS } from './error-contract-lms-governed-rows';
import { COHORT_CLASS_ERROR_ROWS } from './error-contract-cohort-class-rows';
import { WAVE_B_ERROR_ROWS } from './error-contract-wave-b-rows';
import {
  FIRST_SCHOOL_PORTAL_V1_ERROR_ROWS,
  FIRST_SCHOOL_PORTAL_V1_LEGACY_ALIASES,
} from './error-contract-v1-rows';
import {
  WAVE_A1_ERROR_ROWS,
  WAVE_A1_LEGACY_ALIASES,
} from './error-contract-wave-a1-rows';
import {
  WAVE_F_ERROR_ROWS,
  WAVE_F_LEGACY_ALIASES,
} from './error-contract-wave-f-rows';
import {
  WAVE_A2_ERROR_ROWS,
  WAVE_A2_LEGACY_ALIASES,
} from './error-contract-wave-a2-rows';
import {
  WAVE_C1_ERROR_ROWS,
  WAVE_C1_LEGACY_ALIASES,
} from './error-contract-wave-c1-rows';

/** Envelope major the server emits. Clients treat any other value as unknown. */
export const ERROR_ENVELOPE_VERSION = 1;

export const ERROR_RETRYABILITY = [
  'never',
  'after_user_action',
  'after_retry_after',
  'with_backoff',
  'reconcile_first',
] as const;
export type ErrorRetryability = (typeof ERROR_RETRYABILITY)[number];

export const ERROR_RECONCILIATION = [
  'none',
  'replay_same_intent',
  'read_status_by_intent',
  'resolve_conflict',
] as const;
export type ErrorReconciliation = (typeof ERROR_RECONCILIATION)[number];

/** The client state transition vocabulary shared by both generated clients. */
export const ERROR_CLIENT_TRANSITIONS = [
  'show_field_errors',
  'sign_in_again',
  'access_removed',
  'not_available_for_school',
  'update_app',
  'provider_wait_and_check_status',
  'review_conflict',
  'retry_later',
  'check_result',
  'unavailable',
] as const;
export type ErrorClientTransition = (typeof ERROR_CLIENT_TRANSITIONS)[number];

export const ERROR_DISCLOSURE = [
  'safe_fields_only',
  'non_disclosing',
  'opaque',
] as const;
export type ErrorDisclosure = (typeof ERROR_DISCLOSURE)[number];

export interface ErrorRegistryEntry {
  readonly code: string;
  readonly status: number;
  readonly meaning: string;
  readonly message_key: string;
  /** Allowlisted detail keys; anything else is dropped before serialization. */
  readonly details: readonly string[];
  readonly retryability: ErrorRetryability;
  readonly reconciliation: ErrorReconciliation;
  readonly client_transition: ErrorClientTransition;
  readonly disclosure: ErrorDisclosure;
}

const entry = (e: ErrorRegistryEntry): ErrorRegistryEntry => Object.freeze(e);

/*
 * Audience and quiet-hours lifecycle refusals (feature 09). WORKING LABEL code
 * names until feature 53 registers them with the operations' admission.
 */
type Handling = Pick<
  ErrorRegistryEntry,
  'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
>;
const COMM_FORBIDDEN: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'access_removed',
  disclosure: 'opaque',
};
const COMM_CONFLICT: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'resolve_conflict',
  client_transition: 'review_conflict',
  disclosure: 'opaque',
};
const COMM_MISSING: Handling = {
  retryability: 'never',
  reconciliation: 'none',
  client_transition: 'unavailable',
  disclosure: 'non_disclosing',
};
const COMM_INPUT: Handling = {
  retryability: 'after_user_action',
  reconciliation: 'none',
  client_transition: 'show_field_errors',
  disclosure: 'safe_fields_only',
};
const commRow = (
  code: ErrorCode,
  handling: Handling,
  meaning: string,
): ErrorRegistryEntry =>
  entry({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning,
    message_key: `error.${code.toLowerCase()}`,
    details: [],
    ...handling,
  });

const COMM_LIFECYCLE_ERROR_ROWS: readonly ErrorRegistryEntry[] = [
  commRow(
    ErrorCode.COMM_APPROVAL_APPROVER_REQUIRED,
    COMM_FORBIDDEN,
    'No person the school named may approve this; invite a person and name them as an approver',
  ),
  commRow(
    ErrorCode.COMM_APPROVAL_SELF_REFUSED,
    COMM_FORBIDDEN,
    'The drafter may not approve their own draft; another named approver must',
  ),
  commRow(
    ErrorCode.COMM_LIFECYCLE_INTENT_REUSED,
    COMM_CONFLICT,
    'This intent is already bound to different request content',
  ),
  commRow(
    ErrorCode.COMM_LIFECYCLE_VERSION_CONFLICT,
    COMM_CONFLICT,
    'Another version was written first; read the current one and draft again',
  ),
  commRow(
    ErrorCode.COMM_LIFECYCLE_SCHOOL_NOT_AVAILABLE,
    COMM_MISSING,
    'The school is not available to this caller',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_MEMBER_NOT_AVAILABLE,
    COMM_INPUT,
    'An audience member is not a current recipient for this school and purpose',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE,
    COMM_INPUT,
    'The conversation is not available for this audience',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_LOCALE_NOT_ACTIVATED,
    COMM_INPUT,
    'The language is not activated for this school',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_NOT_IN_FORCE,
    COMM_CONFLICT,
    'The audience version to supersede is no longer in force',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_DRAFT_NOT_FOUND,
    COMM_MISSING,
    'No such audience draft for this school',
  ),
  commRow(
    ErrorCode.COMM_AUDIENCE_ALREADY_PUBLISHED,
    COMM_CONFLICT,
    'This draft is already published',
  ),
  commRow(
    ErrorCode.COMM_QUIET_HOURS_INVALID,
    COMM_INPUT,
    'The quiet-hours window or its effective period is not valid',
  ),
  commRow(
    ErrorCode.COMM_QUIET_HOURS_DRAFT_NOT_FOUND,
    COMM_MISSING,
    'No such quiet-hours draft for this school',
  ),
  commRow(
    ErrorCode.COMM_QUIET_HOURS_ALREADY_SIGNED,
    COMM_CONFLICT,
    'This draft is already signed',
  ),
  commRow(
    ErrorCode.COMM_QUIET_HOURS_STALE_VERSION,
    COMM_CONFLICT,
    'A newer quiet-hours version is already signed',
  ),
];

export const ERROR_REGISTRY: readonly ErrorRegistryEntry[] = Object.freeze([
  entry({
    code: ErrorCode.IDENTITY_INVITATION_ALREADY_ACCEPTED,
    status: ERROR_STATUS_MAP[ErrorCode.IDENTITY_INVITATION_ALREADY_ACCEPTED],
    meaning:
      'The authenticated subject already accepted its own school invitation',
    message_key: 'error.identity.invitation.already_accepted',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'check_result',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.AUTH_MACHINE_REFUSED,
    status: ERROR_STATUS_MAP[ErrorCode.AUTH_MACHINE_REFUSED],
    meaning: 'The machine request was not admitted',
    message_key: 'error.auth.machine_refused',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'non_disclosing',
  }),
  entry({
    code: 'VALIDATION.FAILED',
    status: 400,
    meaning: 'The request body or parameters failed validation',
    message_key: 'error.validation.failed',
    details: ['fields'],
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
    disclosure: 'safe_fields_only',
  }),
  entry({
    code: ErrorCode.AUTH_SESSION_EXPIRED,
    status: ERROR_STATUS_MAP[ErrorCode.AUTH_SESSION_EXPIRED],
    meaning: 'No valid session; the caller must authenticate again',
    message_key: 'error.auth.sign_in_again',
    details: [],
    retryability: 'after_user_action',
    reconciliation: 'replay_same_intent',
    client_transition: 'sign_in_again',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.AUTH_ACCESS_REVOKED,
    status: ERROR_STATUS_MAP[ErrorCode.AUTH_ACCESS_REVOKED],
    meaning: 'The principal is authenticated but its access was removed',
    message_key: 'error.auth.access_removed',
    details: [],
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'access_removed',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.RESOURCE_NOT_FOUND,
    status: ERROR_STATUS_MAP[ErrorCode.RESOURCE_NOT_FOUND],
    meaning:
      'Missing or out-of-scope resource; the two are indistinguishable by design',
    message_key: 'error.resource.not_found',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'non_disclosing',
  }),
  entry({
    code: ErrorCode.SYNC_CONFLICT,
    status: ERROR_STATUS_MAP[ErrorCode.SYNC_CONFLICT],
    meaning: 'Stale version; the server holds a newer value',
    message_key: 'error.sync.conflict',
    details: [
      'server_id',
      'server_updated_at',
      'server_record',
      'server_version',
      'conflict_id',
      'fields',
      'tombstone_token',
      'conflict_id',
    ],
    retryability: 'after_user_action',
    reconciliation: 'resolve_conflict',
    client_transition: 'review_conflict',
    disclosure: 'safe_fields_only',
  }),
  entry({
    code: ErrorCode.SYNC_QUEUE_FULL,
    status: ERROR_STATUS_MAP[ErrorCode.SYNC_QUEUE_FULL],
    meaning: 'Rate or replay budget exhausted; honour Retry-After',
    message_key: 'error.rate_limit.retry_later',
    details: ['retry_after'],
    retryability: 'after_retry_after',
    reconciliation: 'replay_same_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.SERVICE_OVERLOADED,
    status: ERROR_STATUS_MAP[ErrorCode.SERVICE_OVERLOADED],
    meaning:
      'Capacity exhausted before any effect was attempted; honour Retry-After',
    message_key: 'error.rate_limit.retry_later',
    details: [],
    retryability: 'after_retry_after',
    reconciliation: 'replay_same_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.APP_VERSION_UNSUPPORTED,
    status: ERROR_STATUS_MAP[ErrorCode.APP_VERSION_UNSUPPORTED],
    meaning: 'The calling app build is below the supported minimum',
    message_key: 'error.app.update_required',
    details: [],
    retryability: 'after_user_action',
    reconciliation: 'replay_same_intent',
    client_transition: 'update_app',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.RELEASE_OPERATION_DISABLED,
    status: ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED],
    meaning: 'The active release profile does not admit this operation',
    message_key: 'error.release.not_available_for_school',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'not_available_for_school',
    disclosure: 'non_disclosing',
  }),
  entry({
    code: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
    status: ERROR_STATUS_MAP[ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE],
    meaning: 'The release authority is unavailable; no product traffic served',
    message_key: 'error.release.authority_unavailable',
    details: [],
    retryability: 'with_backoff',
    reconciliation: 'replay_same_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.PROVIDER_SERVICE_DEGRADED,
    status: ERROR_STATUS_MAP[ErrorCode.PROVIDER_SERVICE_DEGRADED],
    meaning:
      'An external provider is degraded; any started effect stays indeterminate',
    message_key: 'error.provider.degraded',
    details: [],
    retryability: 'reconcile_first',
    reconciliation: 'read_status_by_intent',
    client_transition: 'provider_wait_and_check_status',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE,
    status: ERROR_STATUS_MAP[ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE],
    meaning:
      'A prior attempt with this key recorded no outcome; the effect may exist',
    message_key: 'error.idempotency.checking_result',
    details: [],
    retryability: 'reconcile_first',
    reconciliation: 'read_status_by_intent',
    client_transition: 'check_result',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.IDEMPOTENCY_KEY_REUSED,
    status: ERROR_STATUS_MAP[ErrorCode.IDEMPOTENCY_KEY_REUSED],
    meaning: 'The key or intent id was reused with a different request',
    message_key: 'error.idempotency.key_reused',
    details: [],
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'check_result',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.INTERNAL_ERROR,
    status: ERROR_STATUS_MAP[ErrorCode.INTERNAL_ERROR],
    meaning: 'Unexpected server failure; internals are never returned',
    message_key: 'error.internal.retry_later',
    details: [],
    retryability: 'with_backoff',
    reconciliation: 'read_status_by_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.SECURITY_PAYLOAD_TOO_LARGE,
    status: ERROR_STATUS_MAP[ErrorCode.SECURITY_PAYLOAD_TOO_LARGE],
    meaning:
      "The request body exceeds this operation's size limit; reduce it before resubmitting",
    message_key: 'error.security.payload_too_large',
    details: [],
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED,
    status: ERROR_STATUS_MAP[ErrorCode.SECURITY_CONTENT_TYPE_UNSUPPORTED],
    meaning:
      'The request body uses an unsupported media type or encoding; correct it before resubmitting',
    message_key: 'error.security.content_type_unsupported',
    details: [],
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD,
    status: ERROR_STATUS_MAP[ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD],
    meaning: 'A legal hold covers this person; nothing was erased',
    message_key: 'error.rights.erasure.legal_hold',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD_UNREADABLE,
    status: ERROR_STATUS_MAP[ErrorCode.RIGHTS_ERASURE_LEGAL_HOLD_UNREADABLE],
    meaning: 'Legal holds could not be read, so nothing was erased',
    message_key: 'error.rights.erasure.legal_hold_unreadable',
    details: [],
    retryability: 'with_backoff',
    reconciliation: 'replay_same_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.APPROVER_NOMINATION_REQUIRED,
    status: ERROR_STATUS_MAP[ErrorCode.APPROVER_NOMINATION_REQUIRED],
    meaning: 'No person the school named for this kind of decision is acting',
    message_key: 'error.approver.nomination_required',
    // The screen offers to invite and name an approver from these two.
    details: ['family', 'next_action'],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'safe_fields_only',
  }),
  ...FIRST_SCHOOL_PORTAL_V1_ERROR_ROWS,
  ...AUTH_SIBLING_ERROR_ROWS,
  ...WAVE_A1_ERROR_ROWS,
  ...WAVE_F_ERROR_ROWS.filter((row) => row.code.startsWith('LMS_GOVERNANCE.')),
  ...COHORT_CLASS_ERROR_ROWS,
  ...LMS_GOVERNED_ERROR_ROWS,
  ...WAVE_A2_ERROR_ROWS,
  ...WAVE_F_ERROR_ROWS.filter((row) => row.code.startsWith('LMS.ACCESS.')),
  ...WAVE_C1_ERROR_ROWS,
  ...WAVE_B_ERROR_ROWS,
  ...COMM_LIFECYCLE_ERROR_ROWS,
]);

const bind = (
  target: string,
  codes: readonly string[],
): Array<[string, string]> => codes.map((code) => [code, target]);

/**
 * Boarding and HR assignment refusals, emitted under their own names and bound
 * to a registered class. ASSIGNMENT_VERSION_CONFLICT is not bound here: LMS
 * emits the same code with a current_version detail that the conflict class
 * would drop. Kept in this file because the release-authority import closure
 * measures it and no sibling module.
 */
const ASSIGNMENT_AND_CONFIGURATION_ALIASES: Readonly<Record<string, string>> =
  Object.fromEntries([
    ...bind(ErrorCode.APPROVER_NOMINATION_REQUIRED, [
      'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
    ]),
    ...bind(ErrorCode.OPERATION_NOT_PERMITTED, [
      'ASSIGNMENT_SELF_APPROVAL_REFUSED',
    ]),
    ...bind(ErrorCode.RESOURCE_NOT_FOUND, [
      'HR_ASSIGNMENT_TARGET_NOT_AVAILABLE',
    ]),
    ...bind(ErrorCode.VALIDATION_FAILED, [
      'ASSIGNMENT_DECISION_INVALID',
      'HR_ASSIGNMENT_DATE_REQUIRED',
    ]),
  ]);

/**
 * Codes emitted today in legacy form, bound to their registered entry. A
 * client decodes both for one version window (mixed-version safe).
 */
export const LEGACY_CODE_ALIASES: Readonly<Record<string, string>> =
  Object.freeze({
    UNAUTHORIZED: ErrorCode.AUTH_SESSION_EXPIRED,
    FORBIDDEN: ErrorCode.OPERATION_NOT_PERMITTED,
    BAD_REQUEST: ErrorCode.VALIDATION_FAILED,
    PAYLOAD_TOO_LARGE: ErrorCode.SECURITY_PAYLOAD_TOO_LARGE,
    [ErrorCode.AUTH_TOKEN_EXPIRED]: ErrorCode.AUTH_SESSION_EXPIRED,
    [ErrorCode.AUTH_TOKEN_INVALID]: ErrorCode.AUTH_SESSION_EXPIRED,
    NOT_FOUND: ErrorCode.RESOURCE_NOT_FOUND,
    TOO_MANY_REQUESTS: ErrorCode.SYNC_QUEUE_FULL,
    [ErrorCode.AUTH_RATE_LIMITED]: ErrorCode.SYNC_QUEUE_FULL,
    RELEASE_AUTHORITY_UNAVAILABLE: ErrorCode.RELEASE_AUTHORITY_UNAVAILABLE,
    IDEMPOTENCY_OUTCOME_INDETERMINATE:
      ErrorCode.IDEMPOTENCY_OUTCOME_INDETERMINATE,
    IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
      ErrorCode.IDEMPOTENCY_KEY_REUSED,
    INTERNAL_SERVER_ERROR: ErrorCode.INTERNAL_ERROR,
    // Already sent on the wire (403) by the feature-entitlement guards; bound
    // to the registered 403 refusal without renaming the emitted code.
    FEATURE_NOT_ENTITLED: ErrorCode.OPERATION_NOT_PERMITTED,
    // SEC-028: the global MFA and forced-password guards' wire codes. A policy
    // that cannot be read is an unreadable authority input: never auto-retried.
    MFA_REQUIRED: ErrorCode.AUTH_MFA_REQUIRED,
    FORCE_PASSWORD_CHANGE: ErrorCode.OPERATION_NOT_PERMITTED,
    MFA_POLICY_UNAVAILABLE: ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE,
    PASSWORD_POLICY_UNAVAILABLE: ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE,
    SECURITY_LIFECYCLE_INVALID: ErrorCode.SECURITY_LIFECYCLE_INVALID,
    SECURITY_LIFECYCLE_STALE_OR_REUSED:
      ErrorCode.SECURITY_LIFECYCLE_STALE_OR_REUSED,
    SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE:
      ErrorCode.SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE,
    SECURITY_LIFECYCLE_AUTHORITY_REQUIRED:
      ErrorCode.SECURITY_LIFECYCLE_AUTHORITY_REQUIRED,
    SECURITY_LIFECYCLE_SELF_DECISION:
      ErrorCode.SECURITY_LIFECYCLE_SELF_DECISION,
    SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED:
      ErrorCode.SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED,
    SECURITY_ROUND_APPROVER_NOT_AVAILABLE:
      ErrorCode.SECURITY_ROUND_APPROVER_NOT_AVAILABLE,
    SECURITY_ROUND_APPROVER_REQUIRED:
      ErrorCode.SECURITY_ROUND_APPROVER_REQUIRED,
    SECURITY_ROUND_APPROVER_NOT_NAMED:
      ErrorCode.SECURITY_ROUND_APPROVER_NOT_NAMED,
    OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE:
      ErrorCode.OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE,
    OPERATION_EVIDENCE_COLLECTOR_REQUIRED:
      ErrorCode.OPERATION_EVIDENCE_COLLECTOR_REQUIRED,
    OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED:
      ErrorCode.OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED,
    OPERATION_EVIDENCE_INVALID: ErrorCode.OPERATION_EVIDENCE_INVALID,
    OPERATION_EVIDENCE_ARTIFACT_MISMATCH:
      ErrorCode.OPERATION_EVIDENCE_ARTIFACT_MISMATCH,
    OPERATION_EVIDENCE_STALE_OR_REUSED:
      ErrorCode.OPERATION_EVIDENCE_STALE_OR_REUSED,
    OPERATION_EVIDENCE_RESULT_FAILED:
      ErrorCode.OPERATION_EVIDENCE_RESULT_FAILED,
    OPERATION_EVIDENCE_RESULT_INVALID:
      ErrorCode.OPERATION_EVIDENCE_RESULT_INVALID,
    ...FIRST_SCHOOL_PORTAL_V1_LEGACY_ALIASES,
    ...WAVE_A2_LEGACY_ALIASES,
    ...WAVE_C1_LEGACY_ALIASES,
    ...APPROVER_LEGACY_ALIASES,
    ...WAVE_A1_LEGACY_ALIASES,
    ...Object.fromEntries(
      Object.entries(WAVE_F_LEGACY_ALIASES).filter(([, code]) =>
        code.startsWith('LMS_GOVERNANCE.'),
      ),
    ),
    ...ASSIGNMENT_AND_CONFIGURATION_ALIASES,
    // Feature 17 D17-HIRE-003: a second hire conflicts with the stored record;
    // bound to the registered conflict class without renaming the emitted code.
    [ErrorCode.STAFF_RECORD_ALREADY_EXISTS]: ErrorCode.SYNC_CONFLICT,
    // D17-HIRE-005: nobody records themselves.
    [ErrorCode.STAFF_SELF_HIRE_REFUSED]: ErrorCode.OPERATION_NOT_PERMITTED,
    // D17-HIRE-006 and 007.
    [ErrorCode.STAFF_RECORD_OTHER_SCHOOL]: ErrorCode.SYNC_CONFLICT,
    [ErrorCode.STAFF_HIRE_NOT_AVAILABLE]: ErrorCode.SYNC_CONFLICT,
  });

const BY_CODE: ReadonlyMap<string, ErrorRegistryEntry> = new Map(
  ERROR_REGISTRY.map((e) => [e.code, e]),
);

/** Registered entry for an emitted (possibly legacy) code, or null. */
export function registryEntryFor(code: string): ErrorRegistryEntry | null {
  return BY_CODE.get(code) ?? BY_CODE.get(LEGACY_CODE_ALIASES[code]) ?? null;
}
