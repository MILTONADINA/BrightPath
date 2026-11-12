/**
 * Forum error handling (spec 68). Clients discriminate by the registered
 * DOMAIN.CATEGORY.SPECIFIC `code` in the canonical `{ error: { code } }`
 * envelope, never by HTTP status alone. Messages never echo content.
 */

interface ErrorEnvelope {
  response?: { status?: number; data?: { error?: { code?: unknown }; code?: unknown } };
}

/** The registered code from the backend error envelope, if any. */
export function forumErrorCode(error: unknown): string | undefined {
  const data = (error as ErrorEnvelope | null)?.response?.data;
  const code = data?.error?.code ?? data?.code;
  return typeof code === 'string' ? code : undefined;
}

export function forumErrorStatus(error: unknown): number | undefined {
  return (error as ErrorEnvelope | null)?.response?.status;
}

/** 403 and 404 reads render the same neutral state (no existence leak). */
export function isForumReadDenied(error: unknown): boolean {
  const status = forumErrorStatus(error);
  return status === 403 || status === 404;
}

const MESSAGES: Record<string, string> = {
  'AUTH.CAPABILITY.REQUIRED': 'You do not have permission for this action.',
  'LMS.FORUM.ANCHOR_INVALID': 'Choose exactly one class for this forum.',
  'LMS.FORUM.NOT_ACTIVE': 'This forum is not open for discussion.',
  'LMS.FORUM.TRANSITION_INVALID': 'This action is not available in the current state.',
  'LMS.FORUM.VERSION_CONFLICT': 'This item changed since you opened it. Reload and try again.',
  'LMS.TOPIC.LOCKED': 'This topic is locked.',
  'LMS.TOPIC.TRANSITION_INVALID': 'This action is not available in the current state.',
  'LMS.REPLY.TRANSITION_INVALID': 'This action is not available for this version of the reply.',
  'LMS.RICH_TEXT.INVALID': 'The text uses formatting that is not allowed, or it is too long.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST:
    'This request was already sent with different content. Start again.',
  'OPERATION.NOT_PERMITTED': 'This action is not available.',
};

/** A neutral, content-free message for a failed forum action. */
export function forumErrorMessage(error: unknown): string {
  const code = forumErrorCode(error);
  if (code && MESSAGES[code]) return MESSAGES[code];
  if (forumErrorStatus(error) === 404) return 'This item is not available.';
  if (forumErrorStatus(error) === 429) return 'Too many requests. Wait a moment and try again.';
  return 'Something went wrong. Please try again.';
}
