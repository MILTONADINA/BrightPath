// Feature 45 success-story error discrimination. Clients discriminate by the
// registered `code`, never by HTTP status alone, and never render raw server
// text. Codes are those in backend/src/common/errors/error-codes.ts plus the
// shared IdempotencyInterceptor 409 codes and the release-admission codes.

export type StoryErrorKind =
  | 'release-disabled'
  | 'capability'
  | 'publication-denied'
  | 'not-found'
  | 'conflict'
  | 'network'
  | 'validation'
  | 'rate-limited'
  | 'unknown';

/** Reasons the server's evaluateStoryPublication can return (details.reason). */
export type StoryDenialReason =
  | 'WITHDRAWN'
  | 'CLAIM_NOT_VERIFIED'
  | 'SUBJECT_AUTHORITY_MISSING'
  | 'AUDIENCE_OR_EXPIRY_MISSING'
  | 'FIELDS_NOT_APPROVED';

export interface StoryError {
  kind: StoryErrorKind;
  code: string | null;
  reason: StoryDenialReason | null;
}

const CODE_KIND: Record<string, StoryErrorKind> = {
  'RELEASE.OPERATION.DISABLED': 'release-disabled',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'release-disabled',
  RELEASE_AUTHORITY_UNAVAILABLE: 'release-disabled',
  'ALUMNI.CAPABILITY.NOT_GRANTED': 'capability',
  'ALUMNI.STORY.PUBLICATION_DENIED': 'publication-denied',
  'ALUMNI.STORY.NOT_FOUND': 'not-found',
  IDEMPOTENCY_OUTCOME_INDETERMINATE: 'conflict',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'conflict',
  IDEMPOTENCY_LEGACY_RECORD_UNBOUND: 'conflict',
};

const REASONS: readonly StoryDenialReason[] = [
  'WITHDRAWN',
  'CLAIM_NOT_VERIFIED',
  'SUBJECT_AUTHORITY_MISSING',
  'AUDIENCE_OR_EXPIRY_MISSING',
  'FIELDS_NOT_APPROVED',
];

type Obj = Record<string, unknown>;
const obj = (v: unknown): Obj | null => (typeof v === 'object' && v !== null ? (v as Obj) : null);

function readEnvelope(data: unknown): { code: string | null; details: Obj | null } {
  const d = obj(data);
  if (!d) return { code: null, details: null };
  const env = obj(d.error);
  const code = typeof env?.code === 'string' ? env.code : typeof d.code === 'string' ? d.code : null;
  const details = obj(env?.details) ?? obj(d.details);
  return { code, details };
}

/**
 * Classify an axios-style error. An axios error with no response is a lost
 * response ('network'): the outcome is unknown and the same intent is replayed.
 * A non-HTTP error (for example a malformed response body) is 'unknown'.
 */
export function classifyStoryError(error: unknown): StoryError {
  const e = obj(error);
  const response = obj(e?.response);
  if (!response) {
    return { kind: e?.isAxiosError === true ? 'network' : 'unknown', code: null, reason: null };
  }
  const status = typeof response.status === 'number' ? response.status : 0;
  const { code, details } = readEnvelope(response.data);
  const raw = details?.reason;
  const reason = REASONS.includes(raw as StoryDenialReason) ? (raw as StoryDenialReason) : null;
  if (code && CODE_KIND[code]) return { kind: CODE_KIND[code], code, reason };
  if (status === 409) return { kind: 'conflict', code, reason: null };
  if (status === 403) return { kind: 'capability', code, reason: null };
  if (status === 400) return { kind: 'validation', code, reason: null };
  if (status === 429) return { kind: 'rate-limited', code, reason: null };
  return { kind: 'unknown', code, reason: null };
}

/** Denied = the operation is not available to this caller (stop the editor). */
export function isDenied(e: StoryError | null): boolean {
  return !!e && (e.kind === 'release-disabled' || e.kind === 'capability');
}

export const STORY_ERROR_TEXT: Record<StoryErrorKind, string> = {
  'release-disabled': 'Success stories are not available in this release.',
  capability:
    'You do not have success-story editorial permission. Mentorship roles and mentorship consent do not grant it.',
  'publication-denied': 'The server refused to publish this story.',
  'not-found': 'This story was not found, or you are not allowed to act on it.',
  conflict:
    'This story changed, or this action was already sent, while you were working. Reload the editor to start again from what the server confirmed.',
  network:
    'We could not reach BrightPath. Nothing has been confirmed. Check your connection, then check the status.',
  validation: 'Some details were not accepted. Check the form and try again.',
  'rate-limited': 'Too many requests. Wait a moment, then try again.',
  unknown: 'Something went wrong and the action could not be confirmed. Try again later.',
};

export const STORY_DENIAL_TEXT: Record<StoryDenialReason, string> = {
  WITHDRAWN: 'The story has been withdrawn. A withdrawn story cannot be published again.',
  CLAIM_NOT_VERIFIED:
    'The claims in this version of the story are not verified. Record a claim verification first.',
  SUBJECT_AUTHORITY_MISSING:
    'There is no current subject consent or lawful basis. Mentorship consent does not count.',
  AUDIENCE_OR_EXPIRY_MISSING: 'Choose an audience and an expiry date in the future.',
  FIELDS_NOT_APPROVED: 'Only fields the subject authority approved can be published.',
};

export function storyErrorText(e: StoryError): string {
  if (e.kind === 'publication-denied' && e.reason) {
    return `${STORY_ERROR_TEXT['publication-denied']} ${STORY_DENIAL_TEXT[e.reason]}`;
  }
  return STORY_ERROR_TEXT[e.kind];
}
