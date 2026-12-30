/**
 * Classifies a backendApi failure into the screen states FR-007 requires.
 * Clients discriminate by the envelope `code`, never by HTTP status alone
 * (cross-spec API conventions). A mutation with no response at all is
 * `indeterminate`: the server may have committed it, so the screen must not
 * claim failure or success and must retry only under the same intent.
 */

export type CollectionFailureKind =
  | 'offline'
  | 'indeterminate'
  | 'denied'
  | 'disabled'
  | 'not_found'
  | 'conflict'
  | 'validation'
  | 'rate_limited'
  | 'server';

export interface CollectionFailure {
  kind: CollectionFailureKind;
  code: string | null;
  requestId: string | null;
  /** Plain-language message safe to show; never provider or internal text. */
  message: string;
}

const DISABLED_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
]);

type HeadersLike = Record<string, unknown> & { get?: (name: string) => unknown };

interface ErrorLike {
  response?: {
    status?: number;
    data?: unknown;
    headers?: HeadersLike;
  };
  code?: string;
}

function envelopeCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) {
    const code = (nested as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === 'string' ? flat : null;
}

function headerRequestId(headers: HeadersLike | undefined): string | null {
  if (!headers) return null;
  const viaGet = typeof headers.get === 'function' ? headers.get('x-request-id') : undefined;
  const raw = viaGet ?? headers['x-request-id'] ?? headers['X-Request-Id'];
  return typeof raw === 'string' && raw.length > 0 && raw.length <= 128 ? raw : null;
}

const MESSAGES: Record<CollectionFailureKind, string> = {
  offline: 'You are offline. Nothing was sent. Reconnect and try again.',
  indeterminate:
    'We could not confirm whether this was saved. Check the record before doing anything else; trying again uses the same request and will not repeat it.',
  denied: 'You do not have permission for this finance action.',
  disabled: 'This finance action is not enabled for this school.',
  not_found: 'This record was not found.',
  conflict: 'Someone changed this record first. Reload to see the current version.',
  validation: 'Some details are missing or not valid. Check the form and try again.',
  rate_limited: 'Too many requests. Wait a moment and try again.',
  server: 'Something went wrong on our side. Try again later.',
};

/** Refusals whose server sentence is our own and says what to do. */
const SENTENCE_CODES = new Set(['FINANCE.FEE_VERSION.UNPUBLISHED', 'FINANCE.SCOPE.INVALID']);

function envelopeMessage(data: unknown): string | null {
  const body = (data ?? {}) as { error?: { message?: unknown }; message?: unknown };
  const message = body.error?.message ?? body.message;
  return typeof message === 'string' && message.length > 0 ? message : null;
}

export function classifyCollectionError(
  error: unknown,
  options: { mutation: boolean; online?: boolean }
): CollectionFailure {
  const e = (error ?? {}) as ErrorLike;
  const response = e.response;
  const online = options.online ?? (typeof navigator === 'undefined' ? true : navigator.onLine);
  if (!response) {
    const kind: CollectionFailureKind = !online
      ? options.mutation
        ? 'indeterminate'
        : 'offline'
      : options.mutation
        ? 'indeterminate'
        : 'server';
    return { kind, code: null, requestId: null, message: MESSAGES[kind] };
  }
  const code = envelopeCode(response.data);
  const requestId = headerRequestId(response.headers);
  const status = response.status ?? 0;
  let kind: CollectionFailureKind;
  if (code && DISABLED_CODES.has(code)) kind = 'disabled';
  else if (status === 401 || status === 403) kind = 'denied';
  else if (status === 404) kind = 'not_found';
  else if (status === 409) kind = 'conflict';
  else if (status === 400 || status === 422) kind = 'validation';
  else if (status === 429) kind = 'rate_limited';
  else if (status >= 500 && options.mutation) kind = 'indeterminate';
  else kind = 'server';
  const sentence = code && SENTENCE_CODES.has(code) ? envelopeMessage(response.data) : null;
  return { kind, code, requestId, message: sentence ?? MESSAGES[kind] };
}
