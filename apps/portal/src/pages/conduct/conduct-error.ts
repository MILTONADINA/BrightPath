/**
 * Classifies a backend failure for the conduct workspace. Clients discriminate
 * by `code`, never by HTTP status alone (features/README.md item 3); the status
 * is only a fallback when no code is present.
 *
 * A 403 and a 404 both render the same "denied" state so the page never
 * confirms whether protected content exists.
 */
import { GATE_CODE_TEXT } from './conduct-copy';

export type ConductErrorKind = 'denied' | 'disabled' | 'gate' | 'offline' | 'error';

export interface ConductErrorInfo {
  kind: ConductErrorKind;
  code: string | null;
  /** Plain sentence for a gate refusal; null for other kinds. */
  gateText: string | null;
}

const DISABLED_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

const DENIED_CODES = new Set([
  'PURPOSE_NOT_GRANTED',
  'DISCLOSURE_DENIED',
  'FORBIDDEN',
]);

interface ErrorLike {
  response?: { status?: number; data?: unknown };
  code?: unknown;
  message?: unknown;
}

function readCode(data: unknown): string | null {
  if (typeof data !== 'object' || data === null) return null;
  const direct = (data as { code?: unknown }).code;
  if (typeof direct === 'string') return direct;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === 'object' && nested !== null) {
    const code = (nested as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  const message = (data as { message?: unknown }).message;
  if (typeof message === 'object' && message !== null) {
    const code = (message as { code?: unknown }).code;
    if (typeof code === 'string') return code;
  }
  return null;
}

export function classifyConductError(error: unknown): ConductErrorInfo {
  const err = (error ?? {}) as ErrorLike;
  const status = err.response?.status;
  const code = readCode(err.response?.data);

  if (!err.response && typeof navigator !== 'undefined' && !navigator.onLine) {
    return { kind: 'offline', code: null, gateText: null };
  }
  if (code && DISABLED_CODES.has(code)) {
    return { kind: 'disabled', code, gateText: null };
  }
  if (code && GATE_CODE_TEXT[code]) {
    return { kind: 'gate', code, gateText: GATE_CODE_TEXT[code] };
  }
  if ((code && DENIED_CODES.has(code)) || status === 403 || status === 404) {
    return { kind: 'denied', code, gateText: null };
  }
  return { kind: 'error', code, gateText: null };
}
