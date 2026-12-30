/**
 * Turns a failed progression call into one screen state (FR-005, FR-007).
 *
 * The disabled-operation answer is recognised by its `code`, never by the HTTP status
 * (features/README convention): a plain 404 is the uniform not-found and must not be shown
 * as "not enabled". Other refusals fall back to the status class when the code is not
 * known here, so an unregistered code only costs the more specific sentence.
 *
 * Copy says what happened and what to do next, and never repeats server text, ids or
 * provider detail. The request id is the only reference shown.
 */
export const RELEASE_OPERATION_DISABLED_CODE = 'RELEASE.OPERATION.DISABLED';
/** Today's fail-closed guard answer and its target spelling (spec, cross-spec conventions). */
export const RELEASE_AUTHORITY_UNAVAILABLE_CODES: readonly string[] = [
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
];

export type ProgressionFailureKind =
  | 'not_enabled'
  | 'release_unavailable'
  | 'signed_out'
  | 'denied'
  | 'not_found'
  | 'conflict'
  | 'unprocessable'
  | 'invalid'
  | 'rate_limited'
  | 'offline'
  | 'unknown_outcome'
  | 'error';

export interface ProgressionFailure {
  kind: ProgressionFailureKind;
  /** Registered server code when one was sent. Used to pick a sentence, never displayed. */
  code: string | null;
  requestId: string | null;
  title: string;
  detail: string;
}

const COPY: Record<ProgressionFailureKind, { title: string; detail: string }> = {
  not_enabled: {
    title: 'Not enabled for this release',
    detail: 'Learner progression is not part of this school\'s release yet. Nothing was changed and you do not need to do anything.',
  },
  release_unavailable: {
    title: 'Not available right now',
    detail: 'The service cannot confirm what this release may do at the moment, so nothing was changed. Try again later.',
  },
  signed_out: { title: 'You are signed out', detail: 'Sign in again, then repeat this step. Nothing was saved.' },
  denied: {
    title: 'You do not have permission',
    detail: 'Your account is not granted this action for this school. Ask the person who manages access at the school.',
  },
  not_found: {
    title: 'Not found',
    detail: 'We could not find this record, or it is outside your school. Check the link and try again.',
  },
  conflict: {
    title: 'Something changed first',
    detail: 'Another change took effect before yours, so nothing was saved. What you entered is still on screen. Reload, review the history, then decide again.',
  },
  unprocessable: {
    title: 'This cannot be recorded yet',
    detail: 'Something this step relies on is missing or out of date. Check the policy version and the evidence, then try again. Nothing was saved.',
  },
  invalid: { title: 'Some entries need attention', detail: 'Check each field and try again. Nothing was saved.' },
  rate_limited: { title: 'Too many requests', detail: 'Wait a moment, then try again. Nothing was saved.' },
  offline: {
    title: 'You are offline',
    detail: 'This screen needs a connection. Nothing was sent, and nothing is queued or saved on this device. Reconnect, then try again.',
  },
  unknown_outcome: {
    title: 'We could not confirm this was saved',
    detail: 'The connection dropped before the server answered. Nothing is stored on this device. Try again when you are online: the same request is sent again, so it cannot be applied twice. If you close this tab, what you typed is lost.',
  },
  error: {
    title: 'Something went wrong',
    detail: 'The server could not complete this. Try again. If it keeps happening, give the reference below to support.',
  },
};

/**
 * Sentences for registered refusals. The first five codes are named by the backend
 * contract; the rest follow the same DOMAIN.CATEGORY.SPECIFIC spelling of the feature's
 * error names and only refine the sentence (an unknown code keeps the status-class copy).
 */
const CODE_DETAIL: Record<string, string> = {
  'PROGRESSION.CAPABILITY.NOT_GRANTED': COPY.denied.detail,
  'PROGRESSION.DECIDER.CONFLICT': 'You cannot decide for this learner because of a recorded conflict of interest. Ask another authorized person to decide.',
  'PROGRESSION.TRANSITION.CONFLICT': 'Another change for this learner took effect first, so nothing was saved. What you entered is still on screen. Reload the history, review it, then decide again.',
  'PROGRESSION.REENTRY.PRIOR_INVALID': 'Re-entry needs an earlier membership that ended by withdrawal or graduation. Choose a different earlier membership.',
  IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST: 'This request was already sent with different details. Reload to see what was saved before you send it again.',
  'PROGRESSION.APPEAL.SAME_REVIEWER': 'An appeal must be reviewed by a different person from the one who made the decision.',
  'PROGRESSION.CAPACITY.EXCEEDED': 'The class or group you chose is full. Nothing was saved. Choose another, or ask for its capacity to be changed.',
  'PROGRESSION.COHORT.UNAVAILABLE': 'The class or group you chose is not a published one for this school. Check the reference and try again.',
  'PROGRESSION.MEMBERSHIP.NOT_ACTIVE': 'This learner has no current membership to move from. Reload the history to see the latest record.',
  'PROGRESSION.DECISION.NOT_APPROVED': 'Only a decision that is approved and not yet applied can go into a batch.',
  'PROGRESSION.POLICY.MISSING': 'No approved progression policy applies. The school must supply its policy before this can be recorded.',
  'PROGRESSION.POLICY.NOT_CURRENT': 'The policy version you cited is not the approved one in force. Use the current version.',
  'PROGRESSION.PROGRAMME.UNAVAILABLE': 'This programme type is unavailable until its own rules are approved.',
  'PROGRESSION.DECISION.SUPERSEDED': 'This decision was already corrected or replaced. Reload the history and correct the latest decision instead.',
  'PROGRESSION.RESOURCE.NOT_FOUND': COPY.not_found.detail,
  'PROGRESSION.EVIDENCE.INCOMPLETE': 'Evidence the policy requires is missing, not published or contested. The decision stays open until that evidence is complete.',
};

const STATUS_KIND: Record<number, ProgressionFailureKind> = {
  400: 'invalid',
  401: 'signed_out',
  403: 'denied',
  404: 'not_found',
  409: 'conflict',
  422: 'unprocessable',
  429: 'rate_limited',
};

type Bag = Record<string, unknown>;
const isBag = (value: unknown): value is Bag => typeof value === 'object' && value !== null;
const str = (value: unknown): string | null => (typeof value === 'string' && value.length > 0 ? value : null);

function responseOf(error: unknown): Bag | null {
  return isBag(error) && isBag(error.response) ? error.response : null;
}

/** Canonical envelope `{ error: { code } }`, tolerating a top-level `code`. */
export function progressionErrorCode(error: unknown): string | null {
  const data = responseOf(error)?.data;
  if (!isBag(data)) return null;
  const nested = isBag(data.error) ? str(data.error.code) : null;
  return nested ?? str(data.code);
}

/** `X-Request-Id` response header first, then an id carried in the body. */
export function progressionRequestId(error: unknown): string | null {
  const response = responseOf(error);
  if (!response) return null;
  const headers = response.headers;
  if (isBag(headers)) {
    const viaGetter = typeof headers.get === 'function' ? str((headers.get as (name: string) => unknown)('x-request-id')) : null;
    const direct = viaGetter ?? str(headers['x-request-id']) ?? str(headers['X-Request-Id']);
    if (direct) return direct;
  }
  const data = response.data;
  if (!isBag(data)) return null;
  const fromError = isBag(data.error) ? str(data.error.requestId) ?? str(data.error.request_id) : null;
  const fromMeta = isBag(data.meta) ? str(data.meta.requestId) ?? str(data.meta.request_id) : null;
  return fromError ?? fromMeta;
}

export function isReleaseOperationDisabled(error: unknown): boolean {
  return progressionErrorCode(error) === RELEASE_OPERATION_DISABLED_CODE;
}

function failure(kind: ProgressionFailureKind, code: string | null, requestId: string | null): ProgressionFailure {
  const detail = code && kind !== 'not_enabled' && kind !== 'release_unavailable' ? CODE_DETAIL[code] : undefined;
  return { kind, code, requestId, title: COPY[kind].title, detail: detail ?? COPY[kind].detail };
}

/** A failure raised on this device before any request was sent. */
export function offlineFailure(): ProgressionFailure {
  return failure('offline', null, null);
}

/**
 * `mutation: true` marks a write: with no answer, or a server fault after the request
 * left, the outcome is unknown and is never reported as saved or as not saved.
 */
export function classifyProgressionError(error: unknown, options: { mutation: boolean }): ProgressionFailure {
  const response = responseOf(error);
  const code = progressionErrorCode(error);
  const requestId = progressionRequestId(error);
  if (code === RELEASE_OPERATION_DISABLED_CODE) return failure('not_enabled', code, requestId);
  if (code && RELEASE_AUTHORITY_UNAVAILABLE_CODES.includes(code)) return failure('release_unavailable', code, requestId);
  if (!response) {
    if (options.mutation) return failure('unknown_outcome', null, null);
    const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
    return failure(offline ? 'offline' : 'error', null, null);
  }
  const status = typeof response.status === 'number' ? response.status : 0;
  const kind = STATUS_KIND[status];
  if (kind) return failure(kind, code, requestId);
  // INV-VERIFY-191: a 408 timeout after a write leaves the outcome as uncertain as a 5xx.
  if ((status === 408 || status >= 500) && options.mutation) return failure('unknown_outcome', code, requestId);
  return failure('error', code, requestId);
}

/** True when a retry must reuse the same intent (FR-006). */
export function isOutcomeUnknown(value: ProgressionFailure): boolean {
  return value.kind === 'unknown_outcome';
}
