import { ErrorCode, ERROR_STATUS_MAP } from './error-codes';

/**
 * Feature 40 (FR-009, FR-010): the code-side `{code -> http_status, user_key,
 * next_action}` map. The `ErrorCode` enum stays the single source of truth;
 * this file only projects each registered code to a plain-language user key
 * and a safe typed next action. `Record<ErrorCode, ...>` makes a new code
 * without a next action a compile error, so the map cannot silently drift.
 *
 * A next action never offers a charge-again retry: an unknown provider outcome
 * maps to CHECK_STATUS (reconcile by the original reference).
 */
export const UX_NEXT_ACTIONS = [
  'CORRECT_FIELDS',
  'SIGN_IN_AGAIN',
  'COMPLETE_MFA',
  'REQUEST_ACCESS',
  'CHECK_STATUS',
  'REVIEW_AND_CONFIRM_AGAIN',
  'RELOAD_AND_REVIEW',
  'WAIT_AND_RETRY',
  'CONTACT_ADMINISTRATOR',
  'NONE',
] as const;
export type UxNextAction = (typeof UX_NEXT_ACTIONS)[number];

const NEXT_ACTION: Record<ErrorCode, UxNextAction> = {
  [ErrorCode.AUTH_TOKEN_EXPIRED]: 'SIGN_IN_AGAIN',
  [ErrorCode.AUTH_TOKEN_INVALID]: 'SIGN_IN_AGAIN',
  [ErrorCode.AUTH_ROLE_INSUFFICIENT]: 'REQUEST_ACCESS',
  [ErrorCode.AUTH_TENANT_MISMATCH]: 'REQUEST_ACCESS',
  [ErrorCode.AUTH_MFA_REQUIRED]: 'COMPLETE_MFA',
  [ErrorCode.AUTH_RATE_LIMITED]: 'WAIT_AND_RETRY',
  [ErrorCode.AUTH_SESSION_EXPIRED]: 'SIGN_IN_AGAIN',
  [ErrorCode.AUTH_IMPERSONATION_DENIED]: 'REQUEST_ACCESS',
  [ErrorCode.STUDENT_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.STUDENT_NOT_ENROLLED]: 'RELOAD_AND_REVIEW',
  [ErrorCode.STUDENT_ALREADY_EXISTS]: 'RELOAD_AND_REVIEW',
  [ErrorCode.STUDENT_SUSPENDED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.STUDENT_MINOR_GUARDIAN_REQUIRED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.ATTENDANCE_ALREADY_EXISTS]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_DATE_INVALID]: 'CORRECT_FIELDS',
  [ErrorCode.ATTENDANCE_CLASS_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_POLICY_NOT_CONFIGURED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.ATTENDANCE_POLICY_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_POLICY_NOT_DRAFT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_POLICY_INVALID]: 'CORRECT_FIELDS',
  [ErrorCode.ATTENDANCE_POLICY_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_POLICY_VERSION_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_SESSION_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_SESSION_NOT_CONFIGURED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.ATTENDANCE_SESSION_ALREADY_OPEN]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_SESSION_COMMITTED]: 'RELOAD_AND_REVIEW',
  // Roster drift: the register changed under the teacher; reload and review.
  [ErrorCode.ATTENDANCE_ROSTER_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_COMMIT_INCOMPLETE]: 'CORRECT_FIELDS',
  [ErrorCode.ATTENDANCE_COMMIT_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_MARK_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_CORRECTION_WINDOW_CLOSED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.ATTENDANCE_CORRECTION_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED]: 'CORRECT_FIELDS',
  [ErrorCode.ATTENDANCE_INTENT_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.ATTENDANCE_BULK_MARKING_NOT_APPROVED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.ATTENDANCE_BULK_ALREADY_MARKED]: 'RELOAD_AND_REVIEW',
  [ErrorCode.GRADE_LOCKED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.GRADE_OUT_OF_RANGE]: 'CORRECT_FIELDS',
  [ErrorCode.GRADE_ALREADY_PUBLISHED]: 'RELOAD_AND_REVIEW',
  [ErrorCode.GRADE_ASSESSMENT_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.PAYMENT_INSUFFICIENT_FUNDS]: 'CONTACT_ADMINISTRATOR',
  // A gateway error is not proof the effect did not happen: check status,
  // never charge again.
  [ErrorCode.PAYMENT_GATEWAY_ERROR]: 'CHECK_STATUS',
  [ErrorCode.PAYMENT_DUPLICATE]: 'CHECK_STATUS',
  [ErrorCode.PAYMENT_INVALID_AMOUNT]: 'CORRECT_FIELDS',
  [ErrorCode.SUBSCRIPTION_INACTIVE]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.QUOTA_EXCEEDED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.QUOTA_STUDENTS_LIMIT]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.QUOTA_STAFF_LIMIT]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.QUOTA_STORAGE_LIMIT]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.FILE_TYPE_NOT_ALLOWED]: 'CORRECT_FIELDS',
  [ErrorCode.FILE_SIZE_EXCEEDED]: 'CORRECT_FIELDS',
  [ErrorCode.FILE_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.SYNC_CONFLICT]: 'RELOAD_AND_REVIEW',
  [ErrorCode.SYNC_DEPENDENCY_MISSING]: 'RELOAD_AND_REVIEW',
  [ErrorCode.SYNC_QUEUE_FULL]: 'WAIT_AND_RETRY',
  [ErrorCode.SYNC_USER_CONTEXT_MISMATCH]: 'SIGN_IN_AGAIN',
  [ErrorCode.SYNC_TENANT_CONTEXT_MISMATCH]: 'SIGN_IN_AGAIN',
  [ErrorCode.VALIDATION_FIELD_REQUIRED]: 'CORRECT_FIELDS',
  [ErrorCode.VALIDATION_FIELD_INVALID]: 'CORRECT_FIELDS',
  [ErrorCode.TENANT_NOT_FOUND]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.TENANT_SUSPENDED]: 'CONTACT_ADMINISTRATOR',
  [ErrorCode.MESSAGE_RECIPIENT_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.NOTIFICATION_DELIVERY_FAILED]: 'CHECK_STATUS',
  [ErrorCode.CONVERSATION_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.CONVERSATION_NOT_PARTICIPANT]: 'REQUEST_ACCESS',
  [ErrorCode.MESSAGE_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.MESSAGE_DUPLICATE]: 'RELOAD_AND_REVIEW',
  [ErrorCode.RESOURCE_NOT_FOUND]: 'RELOAD_AND_REVIEW',
  [ErrorCode.RESOURCE_ALREADY_EXISTS]: 'RELOAD_AND_REVIEW',
  [ErrorCode.OPERATION_NOT_PERMITTED]: 'REQUEST_ACCESS',
  [ErrorCode.INTERNAL_ERROR]: 'WAIT_AND_RETRY',
  [ErrorCode.UX_RECONCILE_REQUIRED]: 'CHECK_STATUS',
  [ErrorCode.UX_CONFIRMATION_STALE]: 'REVIEW_AND_CONFIRM_AGAIN',
};

export interface UxErrorProjection {
  code: ErrorCode;
  http_status: number;
  /** Stable i18n key (`errors.<code lower-cased>`); never the server message. */
  user_key: string;
  next_action: UxNextAction;
}

const REGISTERED = new Set<string>(Object.values(ErrorCode));

export function isRegisteredErrorCode(code: string): code is ErrorCode {
  return REGISTERED.has(code);
}

export function userKeyFor(code: ErrorCode): string {
  return `errors.${code.toLowerCase()}`;
}

export function projectErrorCode(code: ErrorCode): UxErrorProjection {
  return {
    code,
    http_status: ERROR_STATUS_MAP[code],
    user_key: userKeyFor(code),
    next_action: NEXT_ACTION[code],
  };
}

/** Every registered code, projected: the table OpenAPI/clients mirror. */
export function errorProjectionTable(): UxErrorProjection[] {
  return (Object.values(ErrorCode) as ErrorCode[]).map(projectErrorCode);
}
