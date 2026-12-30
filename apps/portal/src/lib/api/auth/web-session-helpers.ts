/**
 * FR-011 / ADR-005 transport for the portal web-session client.
 *
 * Every request is same-origin (`/api/v1`), cookie-mediated
 * (`credentials: 'include'`) and NEVER carries an Authorization header: the
 * browser holds only the opaque HttpOnly `__Host-bp_session` cookie, which JS
 * cannot read. The only session value JS keeps is the session-bound CSRF value
 * from GET /auth/web-session/status, sent as `X-BP-CSRF` on unsafe requests.
 * No provider access or refresh token is ever read, stored or forwarded.
 */
import { boundedFetch } from '@/lib/web-session/bounded-fetch';
import { bffMfaResponse, isBffMfaRequest } from './bff-mfa-http';

/** Same-origin BFF base. Deliberately NOT VITE_API_URL: the BFF must be same-origin. */
export const WEB_SESSION_BASE = '/api/v1';
export const CSRF_HEADER = 'x-bp-csrf';
export const IDEMPOTENCY_HEADER = 'X-Idempotency-Key';

const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export type WebSessionFailure =
  | 'denied' // 401: identity-opaque sign-in failure or no live session
  | 'throttled' // 429: generic budget answer
  | 'unavailable' // 503 / network: provider or BFF unavailable
  | 'busy' // signed in, but the session check stayed rate-limited after retries (INV-SEC-197)
  | 'disabled' // 404: ceremony not enabled in this release profile
  | 'not-enabled' // signed in, but stage-two operations are not enabled (ADR-007 §7)
  | 'refused' // 400/403/409/422: generic refusal
  | 'step-up'; // 403 STEP_UP_REQUIRED / AUTH.MFA.REQUIRED

/** One generic message per failure class: never reveals whether an account exists. */
export const WEB_SESSION_MESSAGES: Record<WebSessionFailure, string> = {
  denied: 'Unable to sign in with those details. Check them and try again.',
  throttled: 'Unable to sign in with those details. Check them and try again.',
  unavailable: 'Sign-in is temporarily unavailable. Please try again shortly.',
  busy: 'The service is busy. Wait a moment, then try again.',
  disabled: 'This option is not available.',
  'not-enabled': 'This service is not enabled yet',
  refused: 'This request could not be completed. Please try again.',
  'step-up': 'Please confirm your identity to continue.',
};

export class WebSessionError extends Error {
  /** The refusal's status and headers (Retry-After-* for a 429), read by lib/api/throttle-retry.ts. */
  readonly response?: { status: number; headers: Headers };
  constructor(
    readonly failure: WebSessionFailure,
    readonly status: number,
    headers?: Headers,
  ) {
    super(WEB_SESSION_MESSAGES[failure]);
    this.name = 'WebSessionError';
    if (headers) this.response = { status, headers };
  }
}

function errorCode(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const b = body as { code?: unknown; error?: { code?: unknown } };
  if (typeof b.code === 'string') return b.code;
  if (typeof b.error?.code === 'string') return b.error.code;
  return null;
}

export function classifyFailure(status: number, body: unknown): WebSessionFailure {
  const code = errorCode(body);
  if (status === 401) return 'denied';
  if (status === 429) return 'throttled';
  if (status === 404 || code === 'RELEASE.OPERATION.DISABLED') return 'disabled';
  if (status === 403 && (code === 'STEP_UP_REQUIRED' || code === 'AUTH.MFA.REQUIRED')) return 'step-up';
  if (status >= 500) return 'unavailable';
  return 'refused';
}

/** Unwraps the backend ResponseInterceptor envelope `{ success, data }`. */
export function unwrap<T>(body: unknown): T {
  if (typeof body === 'object' && body !== null && 'success' in body && 'data' in body) {
    return (body as { data: T }).data;
  }
  return body as T;
}

/** Stable client intent id for one user action (reused on retry of that action). */
export function newIntentId(): string {
  const c = globalThis.crypto;
  if (c && typeof c.randomUUID === 'function') return `intent:${c.randomUUID()}`;
  const bytes = new Uint8Array(16);
  c.getRandomValues(bytes);
  return `intent:${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}`;
}

export interface WebSessionRequest {
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
  csrf: string | null;
  idempotencyKey?: string;
  idempotencyHeader?: 'Idempotency-Key';
  fetchImpl?: typeof fetch;
}

/** Builds headers: never Authorization; CSRF only on unsafe methods. */
export function webSessionHeaders(req: Omit<WebSessionRequest, 'path' | 'fetchImpl'>): Record<string, string> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (req.body !== undefined) headers['Content-Type'] = 'application/json';
  if (UNSAFE_METHODS.has(req.method) && req.csrf) headers[CSRF_HEADER] = req.csrf;
  if (req.idempotencyKey) headers[req.idempotencyHeader ?? IDEMPOTENCY_HEADER] = req.idempotencyKey;
  return headers;
}

export async function webSessionResponse(
  req: WebSessionRequest,
): Promise<{ status: number; body: unknown; headers?: Headers }> {
  // Feature 42 FR-012: every session and ceremony request (recovery, setup, MFA, elevation) is bounded.
  const doFetch = boundedFetch(req.fetchImpl ?? fetch);
  let response: Response;
  try {
    if (isBffMfaRequest(req)) return await bffMfaResponse(req, doFetch, webSessionHeaders(req));
    response = await doFetch(`${WEB_SESSION_BASE}${req.path}`, {
      method: req.method,
      credentials: 'include',
      cache: 'no-store',
      redirect: 'error',
      mode: 'same-origin',
      headers: webSessionHeaders(req),
      body: req.body === undefined ? undefined : JSON.stringify(req.body),
    });
  } catch {
    throw new WebSessionError('unavailable', 0);
  }
  if (response.status === 204) return { status: 204, body: undefined };
  let parsed: unknown = null;
  try {
    parsed = await response.json();
  } catch {
    parsed = null;
  }
  return { status: response.status, body: parsed, headers: response.headers };
}

export async function webSessionRequest<T>(req: WebSessionRequest): Promise<T> {
  const { status, body, headers } = await webSessionResponse(req);
  if (status < 200 || status >= 300) throw new WebSessionError(classifyFailure(status, body), status, headers);
  return unwrap<T>(body);
}
