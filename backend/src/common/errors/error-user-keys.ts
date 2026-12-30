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

/**
 * Reviewed next actions. Codes registered by later features have no reviewed
 * mapping yet; they project UNMAPPED_NEXT_ACTION, which never offers a retry
 * (FR-010: an unknown outcome must not invite a charge-again) and only points
 * to the administrator, until each one gets a reviewed entry here.
 */
const NEXT_ACTION: Partial<Record<ErrorCode, UxNextAction>> = {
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

/**
 * Feature 40 FR-009 / FR-016: the plain-language English copy for each next
 * action (FIRST_SCHOOL_PORTAL_V1 is English only; any other locale needs a
 * reviewed translation receipt, see ux-locale-policy.helper). The copy names
 * what the person can do next, never blames them, never asks for a family
 * name, postcode or other Western-only field, and carries no submitted value.
 * Clients render this through `user_key` / `next_action`; this table is the
 * reviewed source they mirror.
 */
export const UX_NEXT_ACTION_COPY_EN: Readonly<Record<UxNextAction, string>> =
  Object.freeze({
    CORRECT_FIELDS:
      'Some details need another look. The highlighted fields say what to change; everything else you entered is kept.',
    SIGN_IN_AGAIN: 'Please sign in again to continue.',
    COMPLETE_MFA:
      'Confirm it is you with your second sign-in step to continue.',
    REQUEST_ACCESS:
      'This needs a permission your account does not have yet. Ask your school administrator for access.',
    CHECK_STATUS:
      'We are still confirming the result. Check the status before trying again.',
    REVIEW_AND_CONFIRM_AGAIN:
      'Something changed since you confirmed. Review the details and confirm again.',
    RELOAD_AND_REVIEW:
      'This record has changed or moved. Reload it and review before you continue.',
    WAIT_AND_RETRY:
      'This is taking longer than usual. Wait a moment and try again.',
    CONTACT_ADMINISTRATOR:
      'This needs your school administrator. Contact them with the reference shown.',
    NONE: 'No action is needed.',
  });

export function nextActionCopy(action: UxNextAction): string {
  return UX_NEXT_ACTION_COPY_EN[action];
}

/** Registered user keys: lower-case dotted identifiers, never prose. */
export const UX_USER_KEY_SHAPE = /^errors\.[a-z0-9_]+(?:\.[a-z0-9_]+)*$/;

/** Conservative projection for a registered code without a reviewed entry. */
export const UNMAPPED_NEXT_ACTION: UxNextAction = 'CONTACT_ADMINISTRATOR';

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
    next_action: NEXT_ACTION[code] ?? UNMAPPED_NEXT_ACTION,
  };
}

/** Every registered code, projected: the table OpenAPI/clients mirror. */
export function errorProjectionTable(): UxErrorProjection[] {
  return (Object.values(ErrorCode) as ErrorCode[]).map(projectErrorCode);
}
