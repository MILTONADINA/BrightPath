/**
 * Feature-67 refusal mapping. Clients discriminate by the envelope `code`,
 * never by HTTP status (features/README.md cross-spec convention). Codes come
 * from backend/src/common/errors/error-codes.ts, the HttpExceptionFilter's
 * generic codes and the release guard; the spec's working labels
 * (THREAD_LOCKED, MODERATION_STALE_VERSION, ...) are accepted as aliases.
 */

export type DiscussionRefusalKind =
  | 'denied'
  | 'unavailable'
  | 'locked'
  | 'stale'
  | 'invalid'
  | 'rate_limited'
  | 'other';

export interface DiscussionRefusal {
  kind: DiscussionRefusalKind;
  code: string | null;
  message: string;
}

const DENIED =
  'This discussion is not available to you. If you think this is wrong, ask your school administrator.';
const UNAVAILABLE = 'This discussion action is not available in this release.';

const BY_CODE: Record<string, { kind: DiscussionRefusalKind; message: string }> = {
  // Denied (one message for 403 and 404 so existence never leaks)
  'LMS.DISCUSSION.NOT_FOUND': { kind: 'denied', message: DENIED },
  'LMS.DISCUSSION.AUDIENCE_DENIED': { kind: 'denied', message: DENIED },
  DISCUSSION_AUDIENCE_DENIED: { kind: 'denied', message: DENIED },
  FORBIDDEN: { kind: 'denied', message: DENIED },
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': { kind: 'denied', message: DENIED },
  NOT_FOUND: { kind: 'denied', message: DENIED },
  // Disabled operation / release authority
  RELEASE_AUTHORITY_UNAVAILABLE: { kind: 'unavailable', message: UNAVAILABLE },
  'RELEASE.OPERATION.DISABLED': { kind: 'unavailable', message: UNAVAILABLE },
  'RELEASE.AUTHORITY.UNAVAILABLE': { kind: 'unavailable', message: UNAVAILABLE },
  // Thread lock
  'LMS.DISCUSSION.THREAD_LOCKED': {
    kind: 'locked',
    message: 'This thread is locked, so your reply was not posted.',
  },
  THREAD_LOCKED: { kind: 'locked', message: 'This thread is locked, so your reply was not posted.' },
  // Stale base version
  'LMS.MODERATION.STALE_VERSION': {
    kind: 'stale',
    message: 'This item changed after you opened it. The thread has been refreshed; review it and try again.',
  },
  MODERATION_STALE_VERSION: {
    kind: 'stale',
    message: 'This item changed after you opened it. The thread has been refreshed; review it and try again.',
  },
  // Content bounds
  CONTENT_TOO_LARGE: { kind: 'invalid', message: 'The text is too long. Shorten it and try again.' },
  'LMS.DISCUSSION.CONTENT_TOO_LARGE': {
    kind: 'invalid',
    message: 'The text is too long. Shorten it and try again.',
  },
  PAYLOAD_TOO_LARGE: { kind: 'invalid', message: 'The text is too long. Shorten it and try again.' },
  'LMS.DISCUSSION.CONTENT_REJECTED': {
    kind: 'invalid',
    message: 'Use plain text only: markup, script or data links and more than 20 links are not accepted.',
  },
  'VALIDATION.FAILED': {
    kind: 'invalid',
    message: 'Some of the details were not accepted. Check the text and reason lengths and try again.',
  },
  // Domain refusals
  'LMS.DISCUSSION.PARENT_INVALID': {
    kind: 'invalid',
    message: 'You cannot reply to that contribution from this thread.',
  },
  'LMS.DISCUSSION.PARTICIPANT_BLOCKED': {
    kind: 'denied',
    message: 'You cannot post in this thread.',
  },
  'LMS.DISCUSSION.NOT_AUTHOR': {
    kind: 'denied',
    message: 'Only the author of this contribution can correct it.',
  },
  'LMS.DISCUSSION.POLICY_NOT_CONFIGURED': {
    kind: 'unavailable',
    message: 'Your school has not set the policy this action needs yet.',
  },
  'LMS.DISCUSSION.APPEAL_WINDOW_CLOSED': {
    kind: 'invalid',
    message: 'The appeal window for this decision has closed.',
  },
  'LMS.DISCUSSION.INTENT_CONFLICT': {
    kind: 'invalid',
    message: 'This request was already sent with different details. Close the dialog and start again.',
  },
  'LMS.DISCUSSION.TOPIC_NOT_DRAFT': {
    kind: 'invalid',
    message: 'This topic is no longer a draft.',
  },
  'LMS.MODERATION.INVALID_TARGET': {
    kind: 'invalid',
    message: 'This action does not apply to this item in its current state.',
  },
  TOO_MANY_REQUESTS: {
    kind: 'rate_limited',
    message: 'Too many requests. Wait a moment and try again.',
  },
};

/** Reads `{ error: { code } }` (canonical envelope) or a top-level `code`. */
export function discussionErrorCode(error: unknown): string | null {
  if (typeof error !== 'object' || error === null) return null;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope === 'object' && envelope !== null) {
    const code = (envelope as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const top = (data as { code?: unknown }).code;
  return typeof top === 'string' ? top : null;
}

export function discussionRefusal(error: unknown): DiscussionRefusal {
  const code = discussionErrorCode(error);
  const known = code ? BY_CODE[code] : undefined;
  if (known) return { kind: known.kind, code, message: known.message };
  return {
    kind: 'other',
    code,
    message: 'The request did not complete. Check your connection and try again.',
  };
}
