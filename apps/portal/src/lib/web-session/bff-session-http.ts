/**
 * Feature 42 FR-007 transport for the ADR-005 session endpoints
 * (`/api/v1/auth/web-session/*`, BffWebSessionController).
 *
 * Every request is same-origin, carries only the HttpOnly cookie
 * (`credentials: 'include'`) and, for unsafe methods, the in-memory
 * session-bound `x-bp-csrf` proof. It never sets `Authorization`, never reads
 * `document.cookie`, disables HTTP caching and refuses redirects. Response
 * bodies are reduced to an allowlisted projection, so a provider token that a
 * faulty server might echo is dropped before it can reach state or storage.
 */
import {
  BFF_CSRF_PATTERN,
  BFF_SUBJECT_REFERENCE_PATTERN,
  parseSessionStatus as parseCoreStatus,
} from '@/lib/bff/web-session/contract';
import { webSessionResponse, unwrap, WebSessionError } from '@/lib/api/auth/web-session-helpers';
import { clearCsrfProof, getCsrfProof, setCsrfProof } from './csrf-proof';
import { retryWhileThrottled } from './status-throttle-retry';
import type { BffLoginResult, BffPrincipal } from './bff-session-types';

export const BFF_SESSION_BASE = '/api/v1/auth/web-session';

export type FetchLike = (input: string, init: RequestInit) => Promise<Response>;

export interface BffHttpResult {
  /** HTTP status, or 0 when no response was received (network loss). */
  status: number;
  body: unknown;
  /** The registered ADR-007 release 503 (RELEASE_AUTHORITY_UNAVAILABLE), as opposed to any other 503. */
  releaseRefused?: boolean;
  /** INV-SEC-197: sign-in/refresh stood, its stage-two status read stayed throttled (429) after retries. */
  busy?: boolean;
  /** With `busy`: the ceremony's own answer (subject reference and the proof of the cookie it set). */
  rotated?: { subjectReference: string; csrfToken: string } | null;
  /** A refusal's headers (Retry-After for a 429), so a bounded retry waits at least as stated. */
  headers?: Headers;
}

export interface BffRequest {
  method: 'GET' | 'POST';
  path: string;
  body?: Record<string, unknown>;
  /** Attach the session-bound CSRF proof (unsafe cookie requests). */
  csrf?: boolean;
  idempotencyKey?: string;
}

export async function bffRequest(fetcher: FetchLike, request: BffRequest): Promise<BffHttpResult> {
  try {
    const response = await webSessionResponse({
      method: request.method,
      path: `/auth/web-session${request.path}`,
      body: request.body,
      csrf: request.csrf ? getCsrfProof() : null,
      idempotencyKey: request.idempotencyKey,
      idempotencyHeader: 'Idempotency-Key',
      fetchImpl: fetcher as typeof fetch,
    });
    const result: BffHttpResult = { status: response.status, body: unwrap<unknown>(response.body) };
    // A 429 keeps its headers so a bounded retry waits at least the stated Retry-After (INV-SEC-197).
    return response.status === 429 && response.headers
      ? { ...result, headers: response.headers }
      : result;
  } catch (error) {
    return { status: error instanceof WebSessionError ? error.status : 0, body: null };
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ParsedSessionStatus {
  principal: BffPrincipal;
  csrfToken: string;
}

/**
 * Allowlist projection of BffSessionStatusDto. Anything outside
 * `{ principal: { userId, tenantId, role, mustChangePassword, assurance,
 * mfaRequired, subjectReference }, csrfToken }` is discarded; a malformed body
 * is treated as no session. Sign-in and refresh reach this through the status
 * read that follows their ADR-007 §7 answer (lib/bff/web-session/client.ts).
 */
export function parseSessionStatus(body: unknown): ParsedSessionStatus | null {
  try {
    const parsed = parseCoreStatus(body, 200);
    if (!UUID.test(parsed.principal.userId)) return null;
    if (parsed.principal.tenantId !== null && !UUID.test(parsed.principal.tenantId)) return null;
    if (!parsed.principal.role || parsed.principal.role.length > 64) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Re-derive the rotated handle's proof before a ceremony permits continuation. Never replay the ceremony.
 * INV-SEC-197: the ceremony already stood, so a throttled (429) re-read is retried within the status bounds.
 */
export async function rederiveCeremonyCsrf(fetcher: FetchLike): Promise<BffHttpResult | null> {
  clearCsrfProof();
  const result = await retryWhileThrottled(() =>
    bffRequest(fetcher, { method: 'GET', path: '/status' })
  );
  const parsed = result.status === 200 ? parseSessionStatus(result.body) : null;
  if (!parsed) return result.status === 200 ? { status: 403, body: null } : result;
  setCsrfProof(parsed.csrfToken);
  return null;
}

/** A valid sign-in/refresh outcome: a principal, or none when operations are not enabled (ADR-007 §7). */
export interface ParsedSignedIn {
  principal: BffPrincipal | null;
  subjectReference: string;
  csrfToken: string;
}

function parseNotEnabled(body: unknown): { subjectReference: string; csrfToken: string } | null {
  if (typeof body !== 'object' || body === null) return null;
  if (!('principal' in body) || body.principal !== null) return null;
  if (!('operationsEnabled' in body) || body.operationsEnabled !== false) return null;
  if (!('subjectReference' in body) || typeof body.subjectReference !== 'string') return null;
  if (!('csrfToken' in body) || typeof body.csrfToken !== 'string') return null;
  const { subjectReference, csrfToken } = body;
  if (!BFF_SUBJECT_REFERENCE_PATTERN.test(subjectReference) || !BFF_CSRF_PATTERN.test(csrfToken))
    return null;
  return { subjectReference, csrfToken };
}

export function parseSignedIn(body: unknown): ParsedSignedIn | null {
  const parsed = parseSessionStatus(body);
  if (parsed)
    return {
      principal: parsed.principal,
      subjectReference: parsed.principal.subjectReference,
      csrfToken: parsed.csrfToken,
    };
  const none = parseNotEnabled(body);
  return none ? { principal: null, ...none } : null;
}

export function loginResultOf(parsed: ParsedSignedIn): BffLoginResult {
  return parsed.principal
    ? { ok: true, principal: parsed.principal }
    : { ok: true, principal: null, subjectReference: parsed.subjectReference };
}

/** Disabled (route absent / unadmitted) or degraded (authority/storage down). */
export function unavailableReasonFor(status: number): 'disabled' | 'degraded' | 'offline' | null {
  if (status === 0) return 'offline';
  if (status === 404 || status === 501) return 'disabled';
  if (status === 503 || status === 502 || status === 504) return 'degraded';
  return null;
}

/** Random v4 UUID for intent ids / Idempotency-Key values. */
export function newIntentId(): string {
  const c = globalThis.crypto as Crypto & { randomUUID?: () => string };
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = new Uint8Array(16);
  c.getRandomValues(b);
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
