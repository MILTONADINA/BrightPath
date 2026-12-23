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
import {
  FIRST_SCHOOL_PORTAL_V1_ERROR_ROWS,
  FIRST_SCHOOL_PORTAL_V1_LEGACY_ALIASES,
} from './error-contract-v1-rows';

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
      'fields',
      'tombstone_token',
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
    code: ErrorCode.OPERATION_NOT_AVAILABLE,
    status: ERROR_STATUS_MAP[ErrorCode.OPERATION_NOT_AVAILABLE],
    meaning:
      'Server state or an unpublished policy refuses this; the same request gets the same answer',
    message_key: 'error.operation.not_available',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  }),
  entry({
    code: ErrorCode.SERVICE_NOT_CONFIGURED,
    status: ERROR_STATUS_MAP[ErrorCode.SERVICE_NOT_CONFIGURED],
    meaning:
      'A required deployment setting is absent; only an operator can change the outcome',
    message_key: 'error.service.not_configured',
    details: [],
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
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
]);

const bind = (
  target: string,
  codes: readonly string[],
): Array<[string, string]> => codes.map((code) => [code, target]);

/**
 * The approver grant and university lifecycle codes, emitted as they are and
 * bound to a registered class: an entry of their own would need an ErrorCode
 * value and its status row. Binding a code also limits its details to that
 * class's allowlist. Kept in this file because the release-authority import
 * closure measures it and no sibling module.
 */
const APPROVER_AND_UNIVERSITY_ALIASES: Readonly<Record<string, string>> =
  Object.fromEntries([
    ...bind(ErrorCode.OPERATION_NOT_PERMITTED, [
      'APPROVER_FAMILY_UNKNOWN',
      'APPROVER_SELF_NAMING',
      'APPROVER_ISSUER_REQUIRED',
      'APPROVER_GRANT_NOT_FOUND',
      'APPROVER_PERSON_UNAVAILABLE',
      'APPROVER_PERSON_NOT_IN_SCHOOL',
      'APPROVER_NOT_NAMED',
      'APPROVER_WORK_AUTHOR_UNKNOWN',
      'APPROVER_OWN_WORK',
      'RESEARCH_GOVERNANCE_APPROVER_REQUIRED',
      'RESEARCH_GOVERNANCE_SELF_DECISION',
      'RESEARCH_GOVERNANCE_SCOPE_REQUIRED',
      'QUALIFICATION_NAMED_APPROVER_REQUIRED',
      'TERTIARY_POLICY_AUTHORITY_REFUSED',
      'UNIVERSITY_POLICY_PROPOSER_REQUIRED',
      'RESEARCH.POLICY.APPROVER_REQUIRED',
      'RESEARCH.POLICY.SELF_APPROVAL',
    ]),
    ...bind(ErrorCode.RESOURCE_NOT_FOUND, [
      'RESEARCH_GOVERNANCE_SUBJECT_NOT_FOUND',
      'RESEARCH_GOVERNANCE_NOT_FOUND',
      'QUALIFICATION_VERSION_NOT_FOUND',
      'RESEARCH.POLICY.NOT_FOUND',
    ]),
    ...bind(ErrorCode.VALIDATION_FAILED, [
      'RESEARCH_GOVERNANCE_INPUT_INVALID',
      'QUALIFICATION_INPUT_INVALID',
      'QUALIFICATION_RESOURCE_NOT_AVAILABLE',
      'QUALIFICATION_SUBJECT_NOT_AVAILABLE',
      'QUALIFICATION_WINDOW_INVALID',
      'QUALIFICATION_PROVENANCE_REQUIRED',
      'QUALIFICATION_CONFLICT_SCOPE_REQUIRED',
      'QUALIFICATION_DECLARATION_REQUIRED',
      'QUALIFICATION_CONFLICT_NOT_CLEARED',
      'QUALIFICATION_FACT_STATE_INVALID',
      'QUALIFICATION_ACHIEVEMENT_PROVENANCE_REQUIRED',
      'QUALIFICATION_ACHIEVEMENT_NOT_CURRENT',
      'QUALIFICATION_WAIVER_EVIDENCE_REQUIRED',
      'QUALIFICATION_WAIVER_EVIDENCE_STALE',
      'QUALIFICATION_POLICY_INVALID',
      'QUALIFICATION_CURRENT_EVIDENCE_REQUIRED',
      'QUALIFICATION_CRITERION_INVALID',
      'QUALIFICATION_SELF_APPROVAL_REFUSED',
      'QUALIFICATION_DRAFT_REQUIRED',
      'QUALIFICATION_POLICY_NOT_PUBLISHED',
      'QUALIFICATION_CODE_NOT_PUBLISHED',
      'QUALIFICATION_EVIDENCE_NOT_CURRENT',
      'TERTIARY_POLICY_INVALID',
      'RESEARCH.POLICY.INVALID',
      'RESEARCH.POLICY.WINDOW_CONFLICT',
    ]),
    ...bind(ErrorCode.SYNC_CONFLICT, [
      'APPROVER_WINDOW_INVALID',
      'APPROVER_INTENT_CONFLICT',
      'APPROVER_BACKDATE_REFUSED',
      'APPROVER_CORRECTION_SUBJECT_MISMATCH',
      'APPROVER_ALREADY_NAMED',
      'APPROVER_ALREADY_REVOKED',
      'APPROVER_REASON_REQUIRED',
      'RESEARCH_GOVERNANCE_BASE_CONFLICT',
      'RESEARCH_GOVERNANCE_INTENT_CONFLICT',
      'RESEARCH_GOVERNANCE_BACKDATE_REFUSED',
      'RESEARCH_GOVERNANCE_RETRY',
      'QUALIFICATION_VERSION_OR_INTENT_CONFLICT',
      'TERTIARY_POLICY_CHANGED',
      'TERTIARY_POLICY_INTENT_REUSED',
      'RESEARCH.POLICY.INTENT_CONFLICT',
      'RESEARCH.POLICY.VERSION_CONFLICT',
      'RESEARCH.POLICY.DRAFT_REQUIRED',
    ]),
    // Deterministic: never a retry, never a conflict to resolve.
    ...bind(ErrorCode.OPERATION_NOT_AVAILABLE, [
      'APPROVER_ISOLATION_UNSUPPORTED',
      'APPROVER_TRANSACTION_INVALID',
      'APPROVER_ENDING_INCOMPLETE',
      'APPROVER_GRANT_INVALID',
      'APPROVER_LOOKUP_INCOMPLETE',
      'TERTIARY_POLICY_NOT_AVAILABLE',
      'RESEARCH.POLICY.NOT_AVAILABLE',
    ]),
    ...bind(ErrorCode.INTERNAL_ERROR, ['APPROVER_CLOCK_UNAVAILABLE']),
    ...bind(ErrorCode.RELEASE_OPERATION_DISABLED, [
      'RESEARCH_PANEL_LIFECYCLE_NOT_AVAILABLE',
      'RESEARCH_CAPABILITY_LIFECYCLE_NOT_AVAILABLE',
    ]),
  ]);

/**
 * Boarding and HR assignment refusals and the configuration refusals, emitted
 * under their own names and bound to a registered class. ASSIGNMENT_VERSION_
 * CONFLICT is not bound here: LMS emits the same code with a current_version
 * detail that the conflict class would drop.
 */
const ASSIGNMENT_AND_CONFIGURATION_ALIASES: Readonly<Record<string, string>> =
  Object.fromEntries([
    ...bind(ErrorCode.APPROVER_NOMINATION_REQUIRED, [
      'ASSIGNMENT_NAMED_APPROVER_REQUIRED',
      'APPROVER_NOT_NAMED_YET',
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
    ...bind(ErrorCode.SERVICE_NOT_CONFIGURED, [
      'GEMINI_NOT_CONFIGURED',
      'FRONTEND_NOT_CONFIGURED',
      'SEARCH_NOT_CONFIGURED',
      'PROVIDER_NOT_CONFIGURED',
      'EMAIL_SENDER_NOT_CONFIGURED',
      'SMS_SENDER_NOT_CONFIGURED',
    ]),
    ...bind(ErrorCode.PROVIDER_SERVICE_DEGRADED, ['GEMINI_UNAVAILABLE']),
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
    ...FIRST_SCHOOL_PORTAL_V1_LEGACY_ALIASES,
    ...APPROVER_LEGACY_ALIASES,
    ...APPROVER_AND_UNIVERSITY_ALIASES,
    ...ASSIGNMENT_AND_CONFIGURATION_ALIASES,
  });

const BY_CODE: ReadonlyMap<string, ErrorRegistryEntry> = new Map(
  ERROR_REGISTRY.map((e) => [e.code, e]),
);

/** Registered entry for an emitted (possibly legacy) code, or null. */
export function registryEntryFor(code: string): ErrorRegistryEntry | null {
  return BY_CODE.get(code) ?? BY_CODE.get(LEGACY_CODE_ALIASES[code]) ?? null;
}
