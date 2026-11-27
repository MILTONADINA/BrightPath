/**
 * Feature 25 (BP-ERROR-CONTRACT-001; FR-005, SC-001 proxy-HTML case) - the
 * success-path half of the error contract.
 *
 * A captive portal, hotel/school proxy or CDN error page can answer a JSON API
 * request with HTTP 200 and an HTML (or empty, or truncated) body. Axios hands
 * such a body to the success path as a string, and without this guard the
 * shared client would pass it on as data. Spec Edge Case "Captive portal or
 * proxy returns HTML with 200": the client classifies it as a typed
 * unavailable/indeterminate outcome, never as data and never as a decoded
 * success.
 *
 * The guard reuses the shared decoder (./error-envelope.ts) so the outcome kind
 * (`nonJson`, `malformed`, `oversized`) and its `unavailable` transition are the
 * same ones an error status produces; it keeps no second vocabulary. The
 * rejected value is an AxiosError carrying the response, so every existing
 * consumer that decodes Axios failures (portal wrapError) arrives at the same
 * outcome, and it also carries the outcome itself as `errorOutcome`.
 *
 * Opt-in: a client enables it with `expectJsonResponses`; one request can opt
 * out with `config.expectJson = false`. Requests whose `responseType` is not
 * JSON (blob, arraybuffer, stream, text, document) are never inspected, so
 * file downloads and other non-JSON endpoints are unaffected.
 */
import {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { decodeErrorResponse, type ErrorOutcome } from './error-envelope';

declare module 'axios' {
  interface AxiosRequestConfig {
    /**
     * Feature 25 FR-005: per-request override of the client's
     * `expectJsonResponses`. `false` lets a non-JSON 2xx body through.
     */
    expectJson?: boolean;
  }
}

/** Stable Axios error code for a 2xx answer that is not the JSON it claimed. */
export const UNEXPECTED_RESPONSE_SHAPE_CODE = 'ERR_UNEXPECTED_RESPONSE_SHAPE';

const JSON_CONTENT_TYPE = /application\/([\w.+-]+\+)?json/i;
/** Statuses that legitimately carry no body. */
const BODYLESS_STATUSES: ReadonlySet<number> = new Set([204, 205, 304]);
const NON_JSON_RESPONSE_TYPES: ReadonlySet<string> = new Set([
  'blob',
  'arraybuffer',
  'stream',
  'text',
  'document',
  'formdata',
]);

/** The typed rejection for a non-JSON success answer. */
export type UnexpectedResponseShapeError = AxiosError<unknown> & {
  readonly errorOutcome: ErrorOutcome;
};

export function isUnexpectedResponseShapeError(
  error: unknown,
): error is UnexpectedResponseShapeError {
  return (
    error instanceof AxiosError &&
    error.code === UNEXPECTED_RESPONSE_SHAPE_CODE &&
    'errorOutcome' in error
  );
}

function headerContentType(headers: unknown): string | null {
  if (!headers || typeof headers !== 'object') return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value: unknown = getter.call(headers, 'content-type');
    if (typeof value === 'string') return value;
  }
  const record = headers as Record<string, unknown>;
  const value = record['content-type'] ?? record['Content-Type'];
  return typeof value === 'string' ? value : null;
}

/** True when this request's success body must be inspected. */
export function expectsJsonBody(
  config: InternalAxiosRequestConfig | undefined,
  clientDefault: boolean,
): boolean {
  if (!config) return clientDefault;
  if (config.expectJson === false) return false;
  const responseType = (config.responseType ?? 'json').toLowerCase();
  if (NON_JSON_RESPONSE_TYPES.has(responseType)) return false;
  if ((config.method ?? 'get').toLowerCase() === 'head') return false;
  return config.expectJson === true || clientDefault;
}

/**
 * Classify a success answer. Returns null when the body is acceptable JSON (or
 * the status carries no body), otherwise the typed decoder outcome.
 */
export function classifySuccessShape(
  response: Pick<AxiosResponse, 'status' | 'headers' | 'data'>,
): ErrorOutcome | null {
  if (BODYLESS_STATUSES.has(response.status)) return null;
  const contentType = headerContentType(response.headers);
  const isJson = JSON_CONTENT_TYPE.test(contentType ?? '');
  // An Axios-parsed JSON body is never a string: a string here is HTML, plain
  // text, an empty body, or JSON the transport could not parse (truncated).
  if (isJson && typeof response.data !== 'string') return null;
  // A body the transport already parsed as JSON whose content-type header was
  // stripped (some test adapters, some gateways) is still JSON.
  if (contentType === null && typeof response.data === 'object' && response.data !== null) {
    return null;
  }
  return decodeErrorResponse({
    status: response.status,
    contentType,
    body: response.data,
  });
}

/**
 * Success-interceptor step: resolve the response unchanged, or reject with a
 * typed UnexpectedResponseShapeError. Never decodes the body as success.
 */
export function guardResponseShape<T extends AxiosResponse>(
  response: T,
  clientDefault: boolean,
): T {
  if (!expectsJsonBody(response.config, clientDefault)) return response;
  const outcome = classifySuccessShape(response);
  if (outcome === null) return response;
  const error = new AxiosError<unknown>(
    `Unexpected non-JSON response (${outcome.kind})`,
    UNEXPECTED_RESPONSE_SHAPE_CODE,
    response.config,
    response.request,
    response,
  ) as UnexpectedResponseShapeError;
  Object.defineProperty(error, 'errorOutcome', {
    value: outcome,
    enumerable: true,
  });
  throw error;
}
