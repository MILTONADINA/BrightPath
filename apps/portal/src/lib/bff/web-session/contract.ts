/**
 * FR-005 (feature 82, BP-BLUEPRINT-0418-001, ADR-005): wire contract of the
 * same-origin BFF web-session endpoints, copied from the backend sources:
 *
 * - routes: backend/src/auth/bff-web-session.controller.ts, served under the
 *   global `api/v1` prefix (backend/src/app-setup.ts) and reached through the
 *   same-origin `/api` proxy (src/lib/bff/api-proxy.ts keeps the path intact);
 * - CSRF header: `x-bp-csrf`, a 43-character base64url value, required on every
 *   cookie-authenticated unsafe request (backend/src/auth/bff-http-policy.helper.ts);
 * - status body: BffSessionStatusDto { principal: BffPrincipalDto, csrfToken }
 *   (backend/src/auth/dto/bff-web-session.dto.ts). It carries no provider token;
 * - sign-in and refresh body: BffPreprincipalAnswerDto { subjectReference,
 *   csrfToken } only (ADR-007 §7, TRUST-R4). The principal, its flags and the
 *   assurance come from the stage-two status read.
 *
 * Plain TypeScript, no MUI and no provider SDK. Nothing here grants authority:
 * the principal summary is presentation input; NestJS authorizes every request.
 */

export const BFF_WEB_SESSION_BASE = '/api/v1/auth/web-session' as const;

export const BFF_WEB_SESSION_PATHS = Object.freeze({
  login: `${BFF_WEB_SESSION_BASE}/login`,
  status: `${BFF_WEB_SESSION_BASE}/status`,
  refresh: `${BFF_WEB_SESSION_BASE}/refresh`,
  logout: `${BFF_WEB_SESSION_BASE}/logout`,
});

/** Exact header name the backend reads (`headers['x-bp-csrf']`). */
export const BFF_CSRF_HEADER = 'X-BP-CSRF' as const;

/** Exact CSRF value shape the backend accepts. */
export const BFF_CSRF_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface BffWebPrincipal {
  readonly userId: string;
  readonly tenantId: string | null;
  /** Display hint only. Role labels never create authority (CLAUDE.md rule 10). */
  readonly role: string;
  readonly mustChangePassword: boolean;
  readonly assurance?: 'aal1' | 'aal2';
  readonly mfaRequired?: boolean;
  /** ADR-007 §7 opaque per-account reference: the identity the portal compares. */
  readonly subjectReference: string;
}

export interface BffWebSessionStatus {
  readonly principal: BffWebPrincipal;
  readonly csrfToken: string;
}

/** ADR-007 §7 answer of sign-in and refresh: nothing beyond these two values. */
export interface BffPreprincipalAnswer {
  readonly subjectReference: string;
  readonly csrfToken: string;
}

/**
 * ADR-007 §7: the status read runs at stage two. When the release profile's only
 * ENABLED publication is the pre-principal baseline, it is refused with the
 * registered 503 whose machine code is this one (backend `ErrorCode`).
 */
export const BFF_RELEASE_UNAVAILABLE_CODE = 'RELEASE_AUTHORITY_UNAVAILABLE' as const;

/** Signed in (§7 answer valid) while stage-two operations are not enabled: no principal exists to show. */
export interface BffOperationsNotEnabled {
  readonly principal: null;
  readonly subjectReference: string;
  readonly csrfToken: string;
  readonly operationsEnabled: false;
}

/** Result of sign-in or refresh: a principal, or the typed operations-not-enabled state. */
export type BffSignedIn = BffWebSessionStatus | BffOperationsNotEnabled;

/** Exact subject-reference shape: HMAC-SHA-256, unpadded base64url. */
export const BFF_SUBJECT_REFERENCE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export type BffWebSessionErrorKind =
  /** 400: malformed request body. */
  | 'bad_request'
  /** 401: no live portal session, or the credentials were rejected. */
  | 'unauthenticated'
  /** 403: origin, fetch metadata, CSRF or Bearer mixing refused. */
  | 'refused'
  /** 429: rate limited. */
  | 'rate_limited'
  /** 429 on the stage-two status read after sign-in/refresh stood: the session exists, retry later. */
  | 'busy'
  /** 404 (switch off: routes unregistered), 5xx or transport failure. */
  | 'unavailable'
  /** The response broke the browser-safe contract (for example it carried a provider token). */
  | 'contract';

export class BffWebSessionError extends Error {
  readonly kind: BffWebSessionErrorKind;
  readonly status: number | null;
  /** True only for the registered ADR-007 release-disabled 503 (RELEASE_AUTHORITY_UNAVAILABLE). */
  readonly releaseRefused: boolean;
  /** `busy` only: the answer of the ceremony that already set its cookie (subject reference and proof). */
  readonly rotated: BffPreprincipalAnswer | null;

  constructor(
    kind: BffWebSessionErrorKind,
    status: number | null,
    releaseRefused = false,
    rotated: BffPreprincipalAnswer | null = null
  ) {
    // The message never echoes a response body: it can hold identity detail.
    super(`BFF web session: ${kind}`);
    this.name = 'BffWebSessionError';
    this.kind = kind;
    this.status = status;
    this.releaseRefused = releaseRefused;
    this.rotated = rotated;
  }
}

export function errorKindForStatus(status: number): BffWebSessionErrorKind {
  if (status === 400) return 'bad_request';
  if (status === 401) return 'unauthenticated';
  if (status === 403) return 'refused';
  if (status === 429) return 'rate_limited';
  return 'unavailable';
}

/**
 * Property names that name a provider credential. The backend contract never
 * sends one; seeing any of them, at any depth, is a contract violation.
 */
const PROVIDER_TOKEN_KEYS = new Set([
  'access_token',
  'accesstoken',
  'refresh_token',
  'refreshtoken',
  'provider_token',
  'providertoken',
  'provider_refresh_token',
  'providerrefreshtoken',
  'id_token',
  'idtoken',
  'session',
  'jwt',
  'bearer',
  'authorization',
]);

/** Three base64url segments starting with a JSON header: a JWT, whatever its key. */
const JWT_SHAPE = /^eyJ[A-Za-z0-9_-]*\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*$/;

const MAX_DEPTH = 8;

/** True when the value carries anything shaped like a provider credential. */
export function carriesProviderToken(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH) return true; // Unbounded nesting is not the contract.
  if (typeof value === 'string') return JWT_SHAPE.test(value.trim());
  if (Array.isArray(value)) return value.some((item) => carriesProviderToken(item, depth + 1));
  if (typeof value !== 'object' || value === null) return false;
  for (const [key, inner] of Object.entries(value)) {
    if (PROVIDER_TOKEN_KEYS.has(key.toLowerCase())) return true;
    if (carriesProviderToken(inner, depth + 1)) return true;
  }
  return false;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Projects a status body onto the browser-safe shape. Unknown fields are
 * dropped; a provider token anywhere, or a missing/malformed field, throws a
 * `contract` error so the caller never receives or keeps the offending body.
 */
export function parseSessionStatus(body: unknown, status: number): BffWebSessionStatus {
  if (!isRecord(body) || carriesProviderToken(body)) {
    throw new BffWebSessionError('contract', status);
  }
  const principal = body.principal;
  const csrfToken = body.csrfToken;
  if (
    !isRecord(principal) ||
    typeof principal.userId !== 'string' ||
    principal.userId.length === 0 ||
    !(principal.tenantId === null || typeof principal.tenantId === 'string') ||
    typeof principal.role !== 'string' ||
    typeof principal.mustChangePassword !== 'boolean' ||
    typeof principal.subjectReference !== 'string' ||
    !BFF_SUBJECT_REFERENCE_PATTERN.test(principal.subjectReference) ||
    typeof csrfToken !== 'string' ||
    !BFF_CSRF_PATTERN.test(csrfToken)
  ) {
    throw new BffWebSessionError('contract', status);
  }
  return Object.freeze({
    principal: Object.freeze({
      userId: principal.userId,
      tenantId: principal.tenantId,
      role: principal.role,
      mustChangePassword: principal.mustChangePassword,
      ...(principal.assurance === 'aal1' || principal.assurance === 'aal2'
        ? { assurance: principal.assurance } : {}),
      ...(typeof principal.mfaRequired === 'boolean' ? { mfaRequired: principal.mfaRequired } : {}),
      subjectReference: principal.subjectReference,
    }),
    csrfToken,
  });
}

/**
 * Projects a sign-in or refresh body onto the §7 answer. Anything else it
 * carries is dropped, never read; a provider token or a malformed value throws
 * a `contract` error.
 */
export function parsePreprincipalAnswer(body: unknown, status: number): BffPreprincipalAnswer {
  if (!isRecord(body) || carriesProviderToken(body)) throw new BffWebSessionError('contract', status);
  const { subjectReference, csrfToken } = body;
  if (
    typeof subjectReference !== 'string' || !BFF_SUBJECT_REFERENCE_PATTERN.test(subjectReference) ||
    typeof csrfToken !== 'string' || !BFF_CSRF_PATTERN.test(csrfToken)
  ) {
    throw new BffWebSessionError('contract', status);
  }
  return Object.freeze({ subjectReference, csrfToken });
}
