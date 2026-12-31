/**
 * BP-ERROR-CONTRACT-001 (feature 25 FR-001/FR-002/FR-004) - registry rows for
 * every ErrorCode reachable from the FIRST_SCHOOL_PORTAL_V1 operations: the 54
 * list-A rows of FIRST_SCHOOL_PORTAL_V1_LIST_A_JOURNEY_MATRIX.md plus the
 * auth / web-session / MFA / step-up / invitation / role-grant ceremonies.
 *
 * Reachability was traced from source, not guessed: the import closure of each
 * operation's controllers, of every global guard/interceptor and of the global
 * HttpExceptionFilter, expanded through the Nest provider bindings those files
 * inject. The spec-owned list of the traced codes is
 * error-contract-v1-reachable.spec.ts. Non-V1 codes are NOT registered here.
 *
 * Every row binds status from ERROR_STATUS_MAP and a per-code localization key
 * `error.<code lower-cased>`. The other fields come from ONE contract class,
 * and each class is the binding the spec already settles for that product
 * state (FR-004), copied from the registered precedent named beside it:
 *
 *   validation    VALIDATION.FAILED: a feature-40 reviewed CORRECT_FIELDS
 *                 next action.
 *   sign_in       AUTH.SESSION.EXPIRED: AUTH.SESSION.REQUIRED (feature 41
 *                 FR-006 "sign in, keep the local draft") or a reviewed
 *                 SIGN_IN_AGAIN next action.
 *   not_found     RESOURCE.NOT_FOUND: every 404 (missing and out-of-scope are
 *                 indistinguishable, US-25.1); no details.
 *   stale_version SYNC.CONFLICT: a 409 version/stale-base conflict, or a 409
 *                 with the reviewed RELOAD_AND_REVIEW next action.
 *   rate_limit    SYNC.QUEUE_FULL: every 429.
 *   update_app    APP.VERSION.UNSUPPORTED: every 426.
 *   indeterminate IDEMPOTENCY.OUTCOME_INDETERMINATE: an effect that may exist
 *                 (FR-008/FR-009) or a reviewed CHECK_STATUS next action.
 *   internal      INTERNAL.ERROR: every 500.
 *   fail_safe     the spec does not settle the transition for this code, so
 *                 the row carries the registry's documented fail-closed binding
 *                 for an unregistered code (errorContractFields): never
 *                 retried, read status by intent, `unavailable`, opaque. It
 *                 still gains its own message_key and allowlist.
 *
 * `details` lists the keys the code's throw sites pass literally (every site,
 * since registration filters them all); redaction still runs on every value
 * (FR-003) and keeps primitives only. A code whose details are not literal
 * keeps none (fail closed). SEC-028 adds the feature-53 typed `fields`
 * projection in redactDetails; GRADE.LOCKED remains pending its detail shape.
 * For the same reason the provider-data-exchange refusals (typed
 * `corrections` issue objects that toExchangeProblem() reads:
 * EXCHANGE.CONNECTION.NOT_ADMITTED, EXCHANGE.SCHEMA.VERSION_EXPIRED,
 * EXCHANGE.IDENTITY.AMBIGUOUS / MAPPING_REQUIRED,
 * EXCHANGE.IDENTIFIER_MAPPING.NOT_EFFECTIVE) stay unregistered. Client-version
 * safe_details now has its own bounded projection. Codes and keys come from the throw-site sweep
 * that error-contract-v1-detail-sweep.spec.ts encodes.
 *
 * SCREAMING_SNAKE codes are LB-11 working labels and cannot be rows here: the
 * registry's DOMAIN.CATEGORY.SPECIFIC shape refuses them and feature 53 owns
 * their final names. Only the 404 ones bind now, through LEGACY_CODE_ALIASES to
 * RESOURCE.NOT_FOUND (the same non-disclosing class).
 */
import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';
import type { ErrorRegistryEntry } from './error-contract.registry';

type ContractBinding = Pick<
  ErrorRegistryEntry,
  'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
>;

const V1_CONTRACT_CLASSES = {
  validation: {
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
    disclosure: 'safe_fields_only',
  },
  sign_in: {
    retryability: 'after_user_action',
    reconciliation: 'replay_same_intent',
    client_transition: 'sign_in_again',
    disclosure: 'opaque',
  },
  not_found: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'non_disclosing',
  },
  stale_version: {
    retryability: 'after_user_action',
    reconciliation: 'resolve_conflict',
    client_transition: 'review_conflict',
    disclosure: 'safe_fields_only',
  },
  rate_limit: {
    retryability: 'after_retry_after',
    reconciliation: 'replay_same_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  },
  update_app: {
    retryability: 'after_user_action',
    reconciliation: 'replay_same_intent',
    client_transition: 'update_app',
    disclosure: 'opaque',
  },
  indeterminate: {
    retryability: 'reconcile_first',
    reconciliation: 'read_status_by_intent',
    client_transition: 'check_result',
    disclosure: 'opaque',
  },
  internal: {
    retryability: 'with_backoff',
    reconciliation: 'read_status_by_intent',
    client_transition: 'retry_later',
    disclosure: 'opaque',
  },
  fail_safe: {
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  },
} as const satisfies Record<string, ContractBinding>;

export type V1ContractClass = keyof typeof V1_CONTRACT_CLASSES;

/** `AUTH.MFA.VERIFICATION_FAILED` -> `error.auth.mfa.verification_failed`. */
export function v1MessageKey(code: string): string {
  return `error.${code.toLowerCase()}`;
}

function v1(
  code: ErrorCode,
  contractClass: V1ContractClass,
  details: readonly string[] = [],
): ErrorRegistryEntry {
  return Object.freeze({
    code,
    status: ERROR_STATUS_MAP[code],
    meaning: `${code} (FIRST_SCHOOL_PORTAL_V1, ${contractClass} binding)`,
    message_key: v1MessageKey(code),
    details: Object.freeze([...details]),
    ...V1_CONTRACT_CLASSES[contractClass],
  });
}

export const FIRST_SCHOOL_PORTAL_V1_ERROR_ROWS: readonly ErrorRegistryEntry[] =
  Object.freeze([
    // validation
    v1(ErrorCode.VALIDATION_FIELD_REQUIRED, 'validation', ['fields']),
    v1(ErrorCode.VALIDATION_FIELD_INVALID, 'validation', ['fields']),
    v1(ErrorCode.VALIDATION_FIELD_UNKNOWN, 'validation', ['fields']),
    v1(ErrorCode.VALIDATION_FIELD_AUTHORITY_REJECTED, 'validation', ['fields']),
    v1(ErrorCode.VALIDATION_COLLECTION_TOO_LARGE, 'validation', ['fields']),
    v1(ErrorCode.VALIDATION_COMBINATION_INVALID, 'validation', ['fields']),
    v1(ErrorCode.AUTH_SESSION_LIST_REASON_REQUIRED, 'validation'),
    v1(ErrorCode.AUTH_SESSION_INTENT_REQUIRED, 'validation'),
    v1(ErrorCode.AUTH_SESSION_CURSOR_INVALID, 'validation'),
    v1(ErrorCode.ATTENDANCE_DATE_INVALID, 'validation', [
      'date',
      'tenantToday',
    ]),
    v1(ErrorCode.GRADE_OUT_OF_RANGE, 'validation', [
      'marks',
      'marksObtained',
      'marks_obtained',
      'maxMarks',
      'maxMarksExact',
      'max_marks',
      'studentId',
    ]),
    v1(ErrorCode.PAYMENT_INVALID_AMOUNT, 'validation', [
      'balance',
      'invoiceId',
    ]),
    // sign_in
    v1(ErrorCode.AUTH_SESSION_REQUIRED, 'sign_in'),
    v1(ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH, 'sign_in'),
    v1(ErrorCode.SYNC_USER_CONTEXT_MISMATCH, 'sign_in'),
    // not_found
    v1(ErrorCode.AUTH_SESSION_REF_NOT_FOUND, 'not_found'),
    v1(ErrorCode.ACADEMIC_POLICY_NOT_FOUND, 'not_found'),
    v1(ErrorCode.ACCESS_GRANT_NOT_FOUND, 'not_found'),
    v1(ErrorCode.ENROLMENT_BATCH_NOT_FOUND, 'not_found'),
    v1(ErrorCode.FINANCE_RESOURCE_NOT_FOUND, 'not_found'),
    v1(ErrorCode.GRADE_ASSESSMENT_NOT_FOUND, 'not_found', ['assessmentId']),
    v1(ErrorCode.GRADE_VERSION_NOT_FOUND, 'not_found'),
    v1(ErrorCode.IDENTITY_CONTEXT_DENIED, 'not_found'),
    v1(ErrorCode.LOCALE_NOT_FOUND, 'not_found'),
    v1(ErrorCode.OPS_SIGNAL_JOURNEY_NOT_FOUND, 'not_found'),
    v1(ErrorCode.PERSISTENCE_RESOURCE_NOT_FOUND, 'not_found'),
    v1(ErrorCode.RELATIONSHIP_NOT_FOUND, 'not_found'),
    v1(ErrorCode.TENANT_NOT_FOUND, 'not_found', ['userId']),
    // stale_version
    v1(ErrorCode.ACCESS_GRANT_VERSION_CONFLICT, 'stale_version'),
    v1(ErrorCode.FINANCE_STALE_BASE, 'stale_version'),
    v1(ErrorCode.FINANCE_FEE_ITEM_VERSION_CONFLICT, 'stale_version'),
    v1(ErrorCode.FINANCE_FEE_POLICY_VERSION_CONFLICT, 'stale_version'),
    v1(ErrorCode.GRADE_CONCURRENT_CHANGE, 'stale_version'),
    v1(ErrorCode.GRADE_STALE_BASE_VERSION, 'stale_version', [
      'current_version',
      'learner_id',
    ]),
    v1(ErrorCode.LOCALE_STALE_BASE_VERSION, 'stale_version'),
    v1(ErrorCode.WORKFLOW_VERSION_STALE, 'stale_version', [
      'currentAssignmentId',
      'currentSchemaVersion',
      'currentVersion',
    ]),
    // rate_limit
    v1(ErrorCode.ABUSE_BUDGET_EXCEEDED, 'rate_limit'),
    v1(ErrorCode.AUTH_CEREMONY_BUDGET_EXHAUSTED, 'rate_limit'),
    v1(ErrorCode.AUTH_MFA_BUDGET_EXHAUSTED, 'rate_limit'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_BUDGET, 'rate_limit'),
    v1(ErrorCode.IDENTITY_INVITATION_QUOTA, 'rate_limit'),
    // SEC-028: preserve the reviewed client-support policy's typed safe details.
    v1(ErrorCode.CLIENT_VERSION_UNSUPPORTED, 'update_app', [
      'retryable',
      'safe_details',
    ]),
    // indeterminate
    v1(ErrorCode.ENROLMENT_BATCH_OUTCOME_UNKNOWN, 'indeterminate'),
    v1(ErrorCode.IDEMPOTENCY_EFFECT_INDETERMINATE, 'indeterminate', [
      'client_replay_policy',
      'reconciliation_identity',
    ]),
    v1(ErrorCode.UX_RECONCILE_REQUIRED, 'indeterminate'),
    // internal
    v1(ErrorCode.AUDIT_FACT_PAYLOAD_REJECTED, 'internal', ['field']),
    v1(ErrorCode.AUDIT_WRITE_FAILED, 'internal'),
    v1(ErrorCode.SECURITY_DECRYPTION_FAILED, 'internal'),
    // fail_safe
    v1(ErrorCode.AUTH_SESSION_SCOPE_REQUIRED, 'fail_safe'),
    v1(ErrorCode.AUTH_SESSION_REVOCATION_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_CAPABILITY_NOT_GRANTED, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_POLICY_CONFLICT, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_ROW_DERIVED, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_TERM_COLLISION, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_TERM_IN_USE, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_TERM_LABEL_TOO_LONG, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_POLICY_NOT_SIGNED, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_POLICY_SELF_SIGN_FORBIDDEN, 'fail_safe'),
    v1(ErrorCode.ACADEMIC_POLICY_DRAFTER_UNRECORDED, 'fail_safe'),
    v1(ErrorCode.ACCESS_AUTHORITY_DENIED, 'fail_safe'),
    v1(ErrorCode.ACCESS_GRANT_CEILING_EXCEEDED, 'fail_safe'),
    v1(ErrorCode.ACCESS_GRANT_DUPLICATE, 'fail_safe'),
    v1(ErrorCode.ACCESS_GRANT_DUTY_CONFLICT, 'fail_safe'),
    v1(ErrorCode.ACCESS_GRANT_LAST_ADMINISTRATOR, 'fail_safe'),
    v1(ErrorCode.ACCESS_GRANT_SELF_ESCALATION, 'fail_safe'),
    // Reachable from the V1 build although alumni is outside list A: the
    // alumni events read is compiled, and every first-school principal that
    // calls it is refused by AlumniEventCapabilityGuard (local staging
    // 2026-11-26: logged registry_unknown_code). No details are passed.
    v1(ErrorCode.ALUMNI_EVENT_CAPABILITY_REQUIRED, 'fail_safe'),
    v1(ErrorCode.AUDIT_CORRECTION_LINK_INVALID, 'fail_safe'),
    v1(ErrorCode.AUDIT_EXPORT_NOT_AUTHORIZED, 'fail_safe'),
    v1(ErrorCode.AUDIT_INTEGRITY_TAMPERED, 'fail_safe'),
    v1(ErrorCode.AUTH_BUDGET_UNCONFIGURED, 'fail_safe'),
    v1(ErrorCode.AUTH_CAPABILITY_DENIED, 'fail_safe'),
    v1(ErrorCode.AUTH_CEREMONY_ATTEMPT_INVALID, 'fail_safe'),
    v1(ErrorCode.AUTH_CEREMONY_CONFLICT, 'fail_safe'),
    v1(ErrorCode.AUTH_CEREMONY_LINK_INVALID, 'fail_safe'),
    v1(ErrorCode.AUTH_CEREMONY_REFUSED, 'fail_safe', ['reason']),
    v1(ErrorCode.AUTH_CEREMONY_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED, 'fail_safe', [
      'retryable',
    ]),
    v1(ErrorCode.AUTH_CREDENTIAL_MIXED, 'fail_safe', ['retryable']),
    v1(ErrorCode.AUTH_ELEVATION_REQUIRED, 'fail_safe'),
    v1(ErrorCode.AUTH_IDEMPOTENCY_KEY_REQUIRED, 'fail_safe', ['header']),
    v1(ErrorCode.AUTH_MFA_BINDING_MISMATCH, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_FACTOR_LIMIT, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_FACTOR_NOT_PENDING, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_FALLBACK_DENIED, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_LAST_FACTOR, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_REQUIRED, 'fail_safe'),
    v1(ErrorCode.AUTH_MFA_VERIFICATION_FAILED, 'fail_safe'),
    v1(ErrorCode.AUTH_PASSWORD_POLICY_REJECTED, 'fail_safe'),
    v1(ErrorCode.AUTH_REAUTH_REQUIRED, 'fail_safe', ['stepUp']),
    v1(ErrorCode.AUTH_SESSION_CREATION_DENIED, 'fail_safe'),
    v1(ErrorCode.AUTH_SUPPORT_ELEVATION_EXPIRED, 'fail_safe'),
    v1(ErrorCode.AUTHORITY_GENERATION_STALE, 'fail_safe'),
    v1(ErrorCode.AUTHORITY_GENERATION_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.DIAGNOSTICS_NOT_ADMITTED, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_CAPACITY_CHANGED, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_CONTENTION, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_DUPLICATE_LEARNER_NUMBER, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_ENROLMENT_EXISTS, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_ENROLMENT_WITHDRAWN, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_FIELDS_REQUIRED, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_ITEM_REJECTED, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_LEARNER_CONFLICT, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_NOT_COMMITTABLE, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_BATCH_TARGET_INVALID, 'fail_safe'),
    v1(ErrorCode.ENROLMENT_EXIT_NOT_ACTIVE, 'fail_safe'),
    v1(ErrorCode.ENTITLEMENT_OPERATION_SUSPENDED, 'fail_safe', ['boundary']),
    v1(ErrorCode.ENTITLEMENT_OPERATION_MAP_UNAVAILABLE, 'fail_safe', [
      'map_version',
      'missing_keys',
    ]),
    v1(ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED, 'fail_safe'),
    v1(ErrorCode.EXPORT_PARTIAL, 'fail_safe'),
    v1(ErrorCode.FINANCE_ALLOCATION_POLICY_ABSENT, 'fail_safe'),
    v1(ErrorCode.FINANCE_AMOUNT_NOT_REPRESENTABLE, 'fail_safe'),
    v1(ErrorCode.FINANCE_APPROVAL_LIMIT_EXCEEDED, 'fail_safe'),
    v1(ErrorCode.FINANCE_SAME_ACTOR, 'fail_safe'),
    v1(ErrorCode.FINANCE_CAPABILITY_DENIED, 'fail_safe'),
    v1(ErrorCode.FINANCE_COHORT_REQUIRED, 'fail_safe'),
    v1(ErrorCode.FINANCE_CURRENCY_MISMATCH, 'fail_safe'),
    v1(ErrorCode.FINANCE_CURRENCY_UNRESOLVED, 'fail_safe', ['source']),
    v1(ErrorCode.FINANCE_EXPORT_TOO_LARGE, 'fail_safe'),
    v1(ErrorCode.FINANCE_FEE_ITEM_IN_USE, 'fail_safe'),
    v1(ErrorCode.FINANCE_FEE_ITEM_OVERLAP, 'fail_safe'),
    v1(ErrorCode.FINANCE_FEE_POLICY_AMBIGUOUS, 'fail_safe', ['fields']),
    v1(ErrorCode.FINANCE_FEE_VERSION_UNPUBLISHED, 'fail_safe'),
    v1(ErrorCode.FINANCE_HEADROOM_EXCEEDED, 'fail_safe'),
    v1(ErrorCode.FINANCE_INTENT_REUSED, 'fail_safe'),
    v1(ErrorCode.FINANCE_LEARNER_MISMATCH, 'fail_safe'),
    v1(ErrorCode.FINANCE_OBLIGATION_CLOSED, 'fail_safe'),
    v1(ErrorCode.FINANCE_PAYER_MISMATCH, 'fail_safe'),
    v1(ErrorCode.FINANCE_PROVENANCE_REQUIRED, 'fail_safe'),
    v1(ErrorCode.FINANCE_REFERENCE_CONFLICT, 'fail_safe'),
    v1(ErrorCode.FINANCE_REVERSAL_UNWIND_REQUIRED, 'fail_safe', ['required']),
    v1(ErrorCode.FINANCE_SCOPE_INVALID, 'fail_safe'),
    v1(ErrorCode.FINANCE_SCOPE_MISMATCH, 'fail_safe'),
    v1(ErrorCode.FINANCE_SEPARATION_OF_DUTIES, 'fail_safe'),
    v1(ErrorCode.FINANCE_SETTLEMENT_NOT_CONCLUSIVE, 'fail_safe'),
    v1(ErrorCode.FINANCE_STATE_INVALID, 'fail_safe'),
    v1(ErrorCode.GRADE_SELF_APPROVAL_FORBIDDEN, 'fail_safe'),
    v1(ErrorCode.GRADE_ASSIGNMENT_REQUIRED, 'fail_safe'),
    v1(ErrorCode.GRADE_LEARNER_NOT_ON_ROSTER, 'fail_safe'),
    v1(ErrorCode.GRADE_NOT_APPROVED, 'fail_safe'),
    v1(ErrorCode.GRADE_REVIEWER_CONFLICT, 'fail_safe'),
    v1(ErrorCode.GRADE_DECISION_DUPLICATE, 'fail_safe'),
    v1(ErrorCode.GRADE_SCALE_CHANGED, 'fail_safe', ['current_version']),
    v1(ErrorCode.GRADE_STAGE_DISABLED, 'fail_safe'),
    v1(ErrorCode.GRADE_SUBMISSION_INCOMPLETE, 'fail_safe', [
      'learner_id',
      'missing_count',
      'unexpected_count',
    ]),
    v1(ErrorCode.GRADE_VALUE_OUT_OF_RANGE, 'fail_safe'),
    v1(ErrorCode.GRADE_INVALID_TRANSITION, 'fail_safe', [
      'current_version',
      'learner_id',
    ]),
    v1(ErrorCode.IDEMPOTENCY_EFFECT_DENIED, 'fail_safe'),
    v1(ErrorCode.IDEMPOTENCY_INTENT_REQUIRED, 'fail_safe', [
      'catalogue_operation_id',
    ]),
    v1(ErrorCode.IDEMPOTENCY_RECONCILIATION_DENIED, 'fail_safe'),
    v1(ErrorCode.IDEMPOTENCY_REQUEST_STALE, 'fail_safe'),
    v1(ErrorCode.IDEMPOTENCY_WINDOW_NOT_CONFIGURED, 'fail_safe', ['reason']),
    v1(ErrorCode.IDENTITY_CONFIG_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_NOT_STARTED, 'fail_safe'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_OPEN, 'fail_safe'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_REFUSED, 'fail_safe'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_STATE, 'fail_safe'),
    v1(ErrorCode.IDENTITY_CONTACT_CHANGE_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.IDENTITY_INVITATION_CONFLICT, 'fail_safe'),
    v1(ErrorCode.IDENTITY_INVITATION_NOT_ISSUED, 'fail_safe'),
    v1(ErrorCode.IDENTITY_INVITATION_REFUSED, 'fail_safe'),
    v1(ErrorCode.IDENTITY_STATUS_EDGE_FORBIDDEN, 'fail_safe'),
    v1(ErrorCode.INVITATION_NOT_REVOCABLE, 'fail_safe'),
    v1(ErrorCode.LIFECYCLE_INTENT_CONFLICT, 'fail_safe', ['counterKey']),
    v1(ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED, 'fail_safe', ['capability']),
    v1(ErrorCode.LIFECYCLE_STEP_UP_REQUIRED, 'fail_safe', ['capability']),
    v1(ErrorCode.LOCALE_CASE_NOT_READY, 'fail_safe'),
    v1(ErrorCode.LOCALE_CODE_INVALID, 'fail_safe'),
    v1(ErrorCode.LOCALE_EFFECTIVE_DATE_INVALID, 'fail_safe'),
    v1(ErrorCode.LOCALE_EFFECTIVE_DATE_NOT_AFTER_CURRENT, 'fail_safe'),
    v1(ErrorCode.LOCALE_ERASURE_EXCEPTION_GROUND_REQUIRED, 'fail_safe'),
    v1(ErrorCode.LOCALE_ERASURE_ITEM_NOT_RETRYABLE, 'fail_safe'),
    v1(ErrorCode.LOCALE_ERASURE_PLAN_NOT_APPROVED, 'fail_safe'),
    v1(ErrorCode.LOCALE_ERASURE_SAME_ACTOR, 'fail_safe'),
    v1(ErrorCode.LOCALE_INSTITUTION_TYPE_MISMATCH, 'fail_safe'),
    v1(ErrorCode.LOCALE_INTENT_IN_FLIGHT, 'fail_safe'),
    v1(ErrorCode.LOCALE_JURISDICTION_NOT_CONFIGURED, 'fail_safe'),
    v1(ErrorCode.LOCALE_LEVELS_EMPTY, 'fail_safe'),
    v1(ErrorCode.LOCALE_LEVEL_CODE_DUPLICATE, 'fail_safe'),
    v1(ErrorCode.LOCALE_LEVEL_ORDINAL_DUPLICATE, 'fail_safe'),
    v1(ErrorCode.LOCALE_SAFEGUARDING_CROSS_DOMAIN, 'fail_safe'),
    v1(ErrorCode.LOCALE_STRUCTURE_EXISTS, 'fail_safe'),
    v1(ErrorCode.LOCALE_SUBJECT_ARCHIVED, 'fail_safe'),
    v1(ErrorCode.LOCALE_SUBJECT_CODE_TAKEN, 'fail_safe'),
    v1(ErrorCode.LOCALE_FUTURE_EFFECTIVE_DATE_UNSUPPORTED, 'fail_safe'),
    v1(ErrorCode.LOCALE_SUBJECT_DUPLICATE, 'fail_safe'),
    v1(ErrorCode.LOCALE_VARIANT_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.LOCALE_VERSION_NOT_CURRENT, 'fail_safe'),
    v1(ErrorCode.OPERATION_NOT_PERMITTED, 'fail_safe', [
      'capability',
      'conversationId',
      'failed',
      'messageId',
      'missing',
      'operation',
      'path',
      'reasonClasses',
      // boarding-redaction.spec FR-013: the caller's own submitted bed label
      // is a non-protected detail the boarding filter keeps.
      'bed_number',
    ]),
    v1(ErrorCode.OPS_SIGNAL_CARDINALITY_UNBOUNDED, 'fail_safe', ['name']),
    v1(ErrorCode.OPS_SIGNAL_FIELD_UNAPPROVED, 'fail_safe', ['name']),
    v1(ErrorCode.OPS_SIGNAL_INVENTORY_EXISTS, 'fail_safe'),
    v1(ErrorCode.PAGE_CURSOR_INVALID, 'fail_safe'),
    v1(ErrorCode.PAGE_SNAPSHOT_EXPIRED, 'fail_safe', ['restart']),
    v1(ErrorCode.PROFILE_CAPABILITY_NOT_GRANTED, 'fail_safe'),
    v1(ErrorCode.PROFILE_INTENT_CONFLICT, 'fail_safe'),
    v1(ErrorCode.RELATIONSHIP_CONFLICT, 'fail_safe'),
    v1(ErrorCode.RELATIONSHIP_INVALID, 'fail_safe'),
    v1(ErrorCode.RELEASE_STATE_CONFLICT, 'fail_safe', ['outcome']),
    v1(ErrorCode.REVOCATION_CUSTODY_PATH_DENIED, 'fail_safe'),
    v1(ErrorCode.REVOCATION_EFFECT_IMMUTABLE, 'fail_safe', ['from', 'to']),
    v1(ErrorCode.REVOCATION_RETAINED_PATH_REFUSED, 'fail_safe'),
    v1(ErrorCode.ACTIVATION_EVIDENCE_REQUIRED, 'fail_safe'),
    v1(ErrorCode.OFFER_UNAVAILABLE, 'fail_safe', ['reason']),
    v1(ErrorCode.SAAS_TERMS_ALREADY_ACTIVE, 'fail_safe', ['state', 'terms_id']),
    v1(ErrorCode.TRIAL_NOT_ELIGIBLE, 'fail_safe', ['state']),
    v1(ErrorCode.SECURITY_ENCRYPTED_SEARCH_REFUSED, 'fail_safe'),
    v1(ErrorCode.SECURITY_FIELD_NOT_ALLOWED, 'fail_safe', ['fields']),
    v1(ErrorCode.SUBSCRIPTION_INACTIVE, 'fail_safe'),
    v1(ErrorCode.TENANT_ARCHIVED_EFFECT_DENIED, 'fail_safe', ['kind']),
    v1(ErrorCode.TENANT_LIFECYCLE_EDGE_FORBIDDEN, 'fail_safe', ['reason']),
    v1(ErrorCode.TENANT_PROVISION_PRIVILEGE_REJECTED, 'fail_safe'),
    v1(ErrorCode.TENANT_PROVISION_PROFILE_INVALID, 'fail_safe', ['field']),
    v1(ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT, 'fail_safe'),
    v1(ErrorCode.TENANT_PROVISION_VERIFIER_UNAVAILABLE, 'fail_safe'),
    v1(ErrorCode.TENANT_RESTRICTED, 'fail_safe', ['boundary']),
    v1(ErrorCode.TENANT_RESTRICTION_CONFLICT, 'fail_safe', [
      'restriction_id',
      'state',
    ]),
    v1(ErrorCode.TENANT_SERVICE_CANCELLED, 'fail_safe', ['boundary']),
    v1(ErrorCode.TENANT_SUPPORT_OPERATION_REQUIRED, 'fail_safe'),
    v1(ErrorCode.TENANT_SUSPENDED, 'fail_safe', ['boundary']),
    v1(ErrorCode.WORKFLOW_STATE_UNKNOWN, 'fail_safe'),
    v1(ErrorCode.WORKFLOW_TRANSITION_NOT_ALLOWED, 'fail_safe'),
    v1(ErrorCode.WORKFLOW_TRANSITION_UNKNOWN, 'fail_safe'),
    v1(ErrorCode.WORKFLOW_VERSION_UNKNOWN, 'fail_safe'),
  ]);

/**
 * Working-label (SCREAMING_SNAKE) 404 codes the V1 operations emit, bound to
 * the one non-disclosing not-found entry without renaming the emitted code.
 */
export const FIRST_SCHOOL_PORTAL_V1_LEGACY_ALIASES: Readonly<
  Record<string, string>
> = Object.freeze({
  [ErrorCode.ACADEMIC_VERSION_NOT_FOUND]: ErrorCode.RESOURCE_NOT_FOUND,
  [ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND]: ErrorCode.RESOURCE_NOT_FOUND,
  [ErrorCode.ATTENDANCE_MARK_NOT_FOUND]: ErrorCode.RESOURCE_NOT_FOUND,
  [ErrorCode.ATTENDANCE_POLICY_NOT_FOUND]: ErrorCode.RESOURCE_NOT_FOUND,
  [ErrorCode.ATTENDANCE_SESSION_NOT_FOUND]: ErrorCode.RESOURCE_NOT_FOUND,
});
