import { ErrorCode } from '../../common/errors/error-codes';

/**
 * features/feature-09 "Audience and quiet-hours policy lifecycles": the
 * registered code of each refusal. The message keeps the text the routes have
 * always sent.
 */
export const COMM_LIFECYCLE_CODES: Readonly<Record<string, ErrorCode>> =
  Object.freeze({
    COMM_APPROVER_REQUIRED_INVITE_AND_NAME:
      ErrorCode.COMM_APPROVAL_APPROVER_REQUIRED,
    COMM_SELF_APPROVAL_REFUSED: ErrorCode.COMM_APPROVAL_SELF_REFUSED,
    COMM_INTENT_REUSED: ErrorCode.COMM_LIFECYCLE_INTENT_REUSED,
    COMM_VERSION_CONFLICT: ErrorCode.COMM_LIFECYCLE_VERSION_CONFLICT,
    COMM_SCHOOL_NOT_AVAILABLE: ErrorCode.COMM_LIFECYCLE_SCHOOL_NOT_AVAILABLE,
    COMM_AUDIENCE_MEMBER_NOT_AVAILABLE:
      ErrorCode.COMM_AUDIENCE_MEMBER_NOT_AVAILABLE,
    COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE:
      ErrorCode.COMM_AUDIENCE_CONVERSATION_NOT_AVAILABLE,
    COMM_AUDIENCE_LOCALE_NOT_ACTIVATED:
      ErrorCode.COMM_AUDIENCE_LOCALE_NOT_ACTIVATED,
    COMM_AUDIENCE_NOT_IN_FORCE: ErrorCode.COMM_AUDIENCE_NOT_IN_FORCE,
    COMM_AUDIENCE_DRAFT_NOT_FOUND: ErrorCode.COMM_AUDIENCE_DRAFT_NOT_FOUND,
    COMM_AUDIENCE_ALREADY_PUBLISHED: ErrorCode.COMM_AUDIENCE_ALREADY_PUBLISHED,
    COMM_QUIET_HOURS_INVALID: ErrorCode.COMM_QUIET_HOURS_INVALID,
    COMM_QUIET_HOURS_DRAFT_NOT_FOUND:
      ErrorCode.COMM_QUIET_HOURS_DRAFT_NOT_FOUND,
    COMM_QUIET_HOURS_ALREADY_SIGNED: ErrorCode.COMM_QUIET_HOURS_ALREADY_SIGNED,
    COMM_QUIET_HOURS_STALE_VERSION: ErrorCode.COMM_QUIET_HOURS_STALE_VERSION,
  });

/** The exception body of a refusal: its registered code beside its text. */
export function commError(message: string): {
  code: ErrorCode;
  message: string;
} {
  const code = COMM_LIFECYCLE_CODES[message];
  if (!code) throw new Error('unregistered communication refusal');
  return { code, message };
}
