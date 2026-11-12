/**
 * Typed error mapping for the feature 87 staff screens.
 *
 * - 401/403 become a non-disclosing `denied` error: the screen never says
 *   whether the requested resource exists (capability grants are deny-all
 *   until OWNER-GRANT-001 is decided, so 403 is the expected state).
 * - POLICY.MISSING (DomainException) and the report policy's
 *   "POLICY_MISSING:" ConflictException message both map to `policy_missing`.
 * - The correlation id is the X-Request-Id header the backend
 *   LoggingInterceptor sets on every response.
 */
import { isAxiosError } from 'axios';

export type TertiaryExamErrorKind =
  | 'denied'
  | 'policy_missing'
  | 'conflict'
  | 'validation'
  | 'not_found'
  | 'offline'
  | 'server';

export interface TertiaryExamApiError {
  kind: TertiaryExamErrorKind;
  code: string | null;
  /** Safe, user-facing message; never echoes protected identifiers on deny. */
  message: string;
  correlationId: string | null;
  status: number | null;
}

interface EnvelopeError {
  code?: unknown;
  message?: unknown;
}

function readEnvelope(data: unknown): EnvelopeError {
  if (typeof data !== 'object' || data === null) return {};
  const err = (data as { error?: unknown }).error;
  if (typeof err === 'object' && err !== null) return err as EnvelopeError;
  return data as EnvelopeError;
}

function headerValue(headers: unknown, name: string): string | null {
  if (!headers || typeof headers !== 'object') return null;
  const h = headers as Record<string, unknown> & { get?: (n: string) => unknown };
  const raw = typeof h.get === 'function' ? h.get(name) : h[name] ?? h[name.toLowerCase()];
  return typeof raw === 'string' && raw.trim() !== '' ? raw : null;
}

export const DENIED_MESSAGE = 'You do not have access to this page or action.';

export function toTertiaryExamError(error: unknown): TertiaryExamApiError {
  if (isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const correlationId = headerValue(error.response?.headers, 'x-request-id');
    if (!error.response) {
      return {
        kind: 'offline',
        code: null,
        message: 'This action needs a connection. Nothing was saved.',
        correlationId: null,
        status: null,
      };
    }
    const env = readEnvelope(error.response.data);
    const code = typeof env.code === 'string' ? env.code : null;
    const message = typeof env.message === 'string' ? env.message : '';
    if (status === 401 || status === 403) {
      return { kind: 'denied', code, message: DENIED_MESSAGE, correlationId, status };
    }
    if (code === 'POLICY.MISSING' || message.startsWith('POLICY_MISSING')) {
      return {
        kind: 'policy_missing',
        code: code ?? 'POLICY.MISSING',
        message: message.replace(/^POLICY_MISSING:\s*/, '') || 'No policy is configured.',
        correlationId,
        status,
      };
    }
    if (status === 404) {
      return { kind: 'not_found', code, message: 'Not found.', correlationId, status };
    }
    if (status === 409) {
      return { kind: 'conflict', code, message: message || 'This changed elsewhere. Reload and retry.', correlationId, status };
    }
    if (status === 400 || status === 422) {
      return { kind: 'validation', code, message: message || 'Check the highlighted fields.', correlationId, status };
    }
    return {
      kind: 'server',
      code,
      message: 'Something went wrong. Nothing was changed by this screen.',
      correlationId,
      status,
    };
  }
  return {
    kind: 'server',
    code: null,
    message: 'Something went wrong. Nothing was changed by this screen.',
    correlationId: null,
    status: null,
  };
}
