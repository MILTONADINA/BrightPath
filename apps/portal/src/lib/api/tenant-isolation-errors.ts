import axios from 'axios';

/**
 * Feature 37 typed error discrimination for audit search and report views.
 * Clients discriminate by the error envelope `code` (`{ error: { code } }`),
 * never by HTTP status (features/README.md cross-spec convention): two codes
 * share 409 (PAGE.SNAPSHOT.EXPIRED and AUDIT.INTEGRITY.TAMPERED) and the
 * denial codes must not reveal whether a record exists.
 */
export type TenantIsolationErrorKind =
  | 'CURSOR_INVALID'
  | 'SNAPSHOT_EXPIRED'
  | 'ELEVATION_REQUIRED'
  | 'TAMPERED'
  | 'DENIED'
  | 'INVALID_FILTER'
  | 'RATE_LIMITED'
  | 'OFFLINE'
  | 'DISABLED'
  | 'UNAVAILABLE';

export interface TenantIsolationError {
  kind: TenantIsolationErrorKind;
  /** Server code when one was sent; never shown verbatim for denials. */
  code: string | null;
  /** Seconds from Retry-After on a throttled read, when present. */
  retryAfterSeconds: number | null;
}

const CODE_KINDS: Readonly<Record<string, TenantIsolationErrorKind>> = {
  'PAGE.CURSOR.INVALID': 'CURSOR_INVALID',
  'PAGE.SNAPSHOT.EXPIRED': 'SNAPSHOT_EXPIRED',
  'SUPPORT.ELEVATION.REQUIRED': 'ELEVATION_REQUIRED',
  'AUDIT.INTEGRITY.TAMPERED': 'TAMPERED',
  FORBIDDEN: 'DENIED',
  // RolesGuard role refusal (registered code, BP-ERROR-CONTRACT-001).
  'OPERATION.NOT_PERMITTED': 'DENIED',
  UNAUTHORIZED: 'DENIED',
  NOT_FOUND: 'DENIED',
  'RESOURCE.NOT_FOUND': 'DENIED',
  'VALIDATION.FAILED': 'INVALID_FILTER',
  BAD_REQUEST: 'INVALID_FILTER',
  TOO_MANY_REQUESTS: 'RATE_LIMITED',
  RELEASE_AUTHORITY_UNAVAILABLE: 'DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE': 'DISABLED',
  'RELEASE.OPERATION.DISABLED': 'DISABLED',
};

function envelopeCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const envelope = (data as { error?: unknown }).error;
  if (typeof envelope !== 'object' || envelope === null) return null;
  const code = (envelope as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

export function toTenantIsolationError(error: unknown): TenantIsolationError {
  if (axios.isAxiosError(error) && error.response) {
    const code = envelopeCode(error.response.data);
    const retryHeader = error.response.headers?.['retry-after'];
    const retryAfter = Number(retryHeader);
    return {
      kind: (code && CODE_KINDS[code]) || 'UNAVAILABLE',
      code,
      retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    };
  }
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  return { kind: offline ? 'OFFLINE' : 'UNAVAILABLE', code: null, retryAfterSeconds: null };
}

/** Denial, tamper and elevation answers render one neutral state (no existence hint). */
export function isNeutralDenial(kind: TenantIsolationErrorKind): boolean {
  return kind === 'DENIED' || kind === 'TAMPERED' || kind === 'ELEVATION_REQUIRED';
}

export class TenantIsolationRequestError extends Error {
  constructor(readonly detail: TenantIsolationError) {
    super(detail.kind);
    this.name = 'TenantIsolationRequestError';
  }
}

export function asTenantIsolationError(error: unknown): TenantIsolationError {
  return error instanceof TenantIsolationRequestError ? error.detail : toTenantIsolationError(error);
}

/** Page size contract: default 25, at most 100. */
export function clampPageLimit(limit?: number): number {
  if (limit === undefined || !Number.isFinite(limit)) return 25;
  return Math.min(100, Math.max(1, Math.trunc(limit)));
}
