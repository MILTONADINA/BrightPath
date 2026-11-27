/**
 * FR-005 (feature 82, ADR-005, CLAUDE.md rule 3): BFF-mode request shaping and
 * step-up detection for the portal's business transport (backendApi).
 *
 * In BFF mode the browser holds no provider token. A business request:
 * - goes to the same-origin `/api/v1` path (never a cross-origin VITE_API_URL);
 * - sends the opaque HttpOnly session cookie (`withCredentials`);
 * - never carries an `Authorization` header (the backend refuses Bearer mixed
 *   with a cookie session);
 * - carries the session-bound `X-BP-CSRF` value on every unsafe method.
 *
 * Plain TypeScript, no provider SDK import. Nothing here grants authority.
 */
import { BFF_CSRF_HEADER } from './web-session/contract';

/** Same-origin versioned API base used in BFF mode. */
export const BFF_SAME_ORIGIN_API_BASE = '/api/v1' as const;

const SAFE_METHODS: ReadonlySet<string> = new Set(['get', 'head', 'options']);

export function isUnsafeMethod(method: string | undefined): boolean {
  return !SAFE_METHODS.has((method ?? 'get').toLowerCase());
}

/** Minimal header bag shape shared by AxiosHeaders and plain objects. */
export interface MutableHeaders {
  [key: string]: unknown;
  set?: (name: string, value: string) => unknown;
  delete?: (name: string) => unknown;
}

export interface BffShapeableConfig {
  method?: string;
  baseURL?: string;
  url?: string;
  withCredentials?: boolean;
  headers: MutableHeaders;
}

function setHeader(headers: MutableHeaders, name: string, value: string): void {
  if (typeof headers.set === 'function') headers.set(name, value);
  else headers[name] = value;
}

function deleteHeader(headers: MutableHeaders, name: string): void {
  if (typeof headers.delete === 'function') headers.delete(name);
  for (const key of Object.keys(headers)) {
    if (key.toLowerCase() === name.toLowerCase()) delete headers[key];
  }
}

/** True when the request URL is absolute (would leave the portal origin). */
export function isAbsoluteUrl(url: string | undefined): boolean {
  return typeof url === 'string' && /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(url.trim());
}

export class BffCrossOriginRequestError extends Error {
  constructor() {
    super('BFF transport: cross-origin business request refused');
    this.name = 'BffCrossOriginRequestError';
  }
}

/**
 * Shapes one outgoing request for BFF mode. `csrfToken` is the in-memory value
 * from the web-session client, or null when none is known (the backend then
 * refuses the unsafe request: fail closed, never a provider fallback).
 */
export function applyBffSessionCredentials<T extends BffShapeableConfig>(config: T, csrfToken: string | null): T {
  if (isAbsoluteUrl(config.url) || isAbsoluteUrl(config.baseURL)) {
    throw new BffCrossOriginRequestError();
  }
  config.baseURL = BFF_SAME_ORIGIN_API_BASE;
  config.withCredentials = true;
  deleteHeader(config.headers, 'Authorization');
  deleteHeader(config.headers, BFF_CSRF_HEADER);
  if (isUnsafeMethod(config.method) && csrfToken !== null) {
    setHeader(config.headers, BFF_CSRF_HEADER, csrfToken);
  }
  return config;
}

/** Typed step-up codes (feature 82: 403 STEP_UP_REQUIRED). */
export const STEP_UP_CODES = Object.freeze(['AUTH.REAUTH.REQUIRED', 'AUTH.MFA.REQUIRED'] as const);
export type StepUpCode = (typeof STEP_UP_CODES)[number];

export interface StepUpSignalInput {
  readonly code: StepUpCode;
  readonly correlationId: string | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function asStepUpCode(value: unknown): StepUpCode | null {
  return typeof value === 'string' && (STEP_UP_CODES as readonly string[]).includes(value)
    ? (value as StepUpCode)
    : null;
}

function headerValue(headers: unknown, name: string): string | null {
  if (!isRecord(headers)) return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value: unknown = (getter as (n: string) => unknown).call(headers, name);
    if (typeof value === 'string' && value.length > 0) return value;
  }
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === name && typeof value === 'string' && value.length > 0) return value;
  }
  return null;
}

/**
 * Reads a 403 step-up denial from an Axios-shaped error. The code is accepted
 * from the canonical envelope `{ error: { code } }` or a flat `{ code }`. The
 * correlation id is the server's X-Request-Id, else the one this client sent.
 * It never reads or returns the rest of the body.
 */
export function stepUpFromError(error: unknown): StepUpSignalInput | null {
  if (!isRecord(error)) return null;
  const response = error.response;
  if (!isRecord(response) || response.status !== 403 || !isRecord(response.data)) return null;
  const body = response.data;
  const envelope = isRecord(body.error) ? body.error : null;
  const code = asStepUpCode(envelope?.code) ?? asStepUpCode(body.code);
  if (code === null) return null;
  const config = isRecord(error.config) ? error.config : null;
  const correlationId =
    headerValue(response.headers, 'x-request-id') ?? headerValue(config?.headers, 'x-request-id');
  return Object.freeze({ code, correlationId });
}

/** Replay marker: a 401 in BFF mode is retried at most once after a refresh. */
export const BFF_SESSION_RETRY_FLAG = '__bffSessionRetry' as const;

export function isBffUnauthorized(error: unknown): boolean {
  if (!isRecord(error) || !isRecord(error.response)) return false;
  return error.response.status === 401;
}

/**
 * Feature 82 FR-011: reads a typed AUTH.SUPPORT_ELEVATION.EXPIRED denial (code
 * only, never the status or the rest of the body) and returns the correlation
 * id the header banner may show. Null for any other error.
 */
export function supportElevationExpiryFromError(error: unknown): { correlationId: string | null } | null {
  if (!isRecord(error) || !isRecord(error.response) || !isRecord(error.response.data)) return null;
  const body = error.response.data;
  const envelope = isRecord(body.error) ? body.error : null;
  const code = envelope?.code ?? body.code;
  if (code !== 'AUTH.SUPPORT_ELEVATION.EXPIRED') return null;
  const config = isRecord(error.config) ? error.config : null;
  const correlationId =
    headerValue(error.response.headers, 'x-request-id') ?? headerValue(config?.headers, 'x-request-id');
  return Object.freeze({ correlationId });
}
