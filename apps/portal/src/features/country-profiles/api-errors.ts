/**
 * Classify a backendApi failure for the country profile screens.
 *
 * The cross-spec convention is that clients discriminate by the canonical
 * envelope `error.code`, not by HTTP status. The disabled-operation codes are
 * matched first; the HTTP status is only a fallback for the generic
 * 401/403/404/409/422/429 meanings in the feature's API Requirements.
 */
import { COPY } from './copy';
import type { ApiFailureKind } from './types';

const PAUSED_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.AUTHORITY.UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
]);

interface ErrorLike {
  response?: { status?: number; data?: unknown };
  code?: string;
  message?: string;
}

function envelopeCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const err = (data as { error?: unknown }).error;
  if (typeof err === 'object' && err !== null) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  }
  const code = (data as { code?: unknown }).code;
  return typeof code === 'string' ? code : null;
}

export function classifyApiFailure(error: unknown): ApiFailureKind {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return 'offline';
  if (typeof error !== 'object' || error === null) return 'unknown';
  const e = error as ErrorLike;
  if (!e.response) {
    // No response at all: a network failure. Online-only feature, so say so.
    return e.code === 'ERR_NETWORK' || e.code === 'ECONNABORTED' ? 'offline' : 'unknown';
  }
  const code = envelopeCode(e.response.data);
  if (code && PAUSED_CODES.has(code)) return 'paused';
  if (code === 'SECURITY.STEP_UP.REQUIRED') return 'step_up';
  switch (e.response.status) {
    case 401: return 'unauthenticated';
    case 403: return 'denied';
    case 404: return 'not_found';
    case 409: return 'conflict';
    case 422: return 'invalid';
    case 429: return 'rate_limited';
    default: return 'unknown';
  }
}

export function failureMessage(kind: ApiFailureKind): string {
  switch (kind) {
    case 'offline': return COPY.offline;
    case 'step_up': return COPY.stepUp;
    case 'denied':
    case 'unauthenticated': return COPY.denied;
    case 'conflict': return COPY.conflict;
    case 'paused': return COPY.paused;
    case 'rate_limited': return COPY.rateLimited;
    case 'not_found':
    case 'invalid':
    case 'unknown': return COPY.genericFailure;
  }
}

/** Reasons returned by the server, when a 422 carries them. */
export function failureReasons(error: unknown): string[] {
  const data = (error as ErrorLike | null)?.response?.data;
  if (typeof data !== 'object' || data === null) return [];
  const err = (data as { error?: { details?: { reasons?: unknown } } }).error;
  const reasons = err?.details?.reasons;
  return Array.isArray(reasons) ? reasons.filter((r): r is string => typeof r === 'string') : [];
}
