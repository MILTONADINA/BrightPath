/**
 * Feature 78 (BP-AUDIT-EXPORT-001) error classification for the portal.
 *
 * Clients discriminate by the envelope `code`, never by HTTP status
 * (features/README.md cross-spec convention). The backend exception filter
 * answers `{ success: false, error: { code, message } }`; the release guard's
 * code is preserved into the same envelope. The envelope carries no
 * correlation id, so the `X-Request-Id` response header is read when present
 * and never invented.
 */
import { AuditIncompleteDownloadError } from './auditEvidence-artifact';

export type AuditEvidenceErrorKind =
  | 'release-disabled'
  | 'denied'
  | 'not-found'
  | 'integrity-break'
  | 'expired'
  | 'rate-limited'
  | 'intent-conflict'
  | 'grant-invalid'
  | 'checkpoint-unavailable'
  | 'validation'
  | 'network'
  | 'incomplete-download'
  | 'unknown';

export interface AuditEvidenceError {
  kind: AuditEvidenceErrorKind;
  code: string | null;
  correlationId: string | null;
}

/** Disabled-operation answers (today and the O-53-4 target forms). */
const RELEASE_DISABLED_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

const CODE_KINDS: Readonly<Record<string, AuditEvidenceErrorKind>> = {
  'AUDIT.EXPORT.NOT_AUTHORIZED': 'denied',
  // Generic guards answer the status-mapped code; RolesGuard answers the
  // registered OPERATION.NOT_PERMITTED (BP-ERROR-CONTRACT-001).
  FORBIDDEN: 'denied',
  'OPERATION.NOT_PERMITTED': 'denied',
  UNAUTHORIZED: 'denied',
  'AUDIT.EXPORT.NOT_FOUND': 'not-found',
  'AUDIT.GRANT.NOT_FOUND': 'not-found',
  'AUDIT.INTEGRITY.BREAK': 'integrity-break',
  'AUDIT.SNAPSHOT.EXPIRED': 'expired',
  'AUDIT.EXPORT.LIMIT_REACHED': 'rate-limited',
  TOO_MANY_REQUESTS: 'rate-limited',
  'AUDIT.INTENT.CONFLICT': 'intent-conflict',
  'AUDIT.GRANT.INVALID': 'grant-invalid',
  'AUDIT.CHECKPOINT.UNAVAILABLE': 'checkpoint-unavailable',
  'VALIDATION.FAILED': 'validation',
  BAD_REQUEST: 'validation',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The envelope code, or the top-level `code` some guards still emit. */
export function envelopeCode(body: unknown): string | null {
  if (!isRecord(body)) return null;
  const nested = body.error;
  if (isRecord(nested) && typeof nested.code === 'string' && nested.code) {
    return nested.code;
  }
  return typeof body.code === 'string' && body.code ? body.code : null;
}

function headerValue(headers: unknown, name: string): string | null {
  if (!isRecord(headers)) return null;
  const getter = (headers as { get?: unknown }).get;
  if (typeof getter === 'function') {
    const value = (getter as (key: string) => unknown).call(headers, name);
    if (typeof value === 'string' && value) return value;
  }
  const raw = headers[name] ?? headers[name.toLowerCase()];
  return typeof raw === 'string' && raw ? raw : null;
}

export function kindForCode(code: string | null): AuditEvidenceErrorKind {
  if (!code) return 'unknown';
  if (RELEASE_DISABLED_CODES.has(code)) return 'release-disabled';
  return CODE_KINDS[code] ?? 'unknown';
}

/** A download failure carries its JSON envelope inside a Blob. */
async function readBody(data: unknown): Promise<unknown> {
  if (typeof Blob !== 'undefined' && data instanceof Blob) {
    try {
      return JSON.parse(await data.text()) as unknown;
    } catch {
      return null;
    }
  }
  return data;
}

/** Classify any thrown value from the backend client; never by status. */
export async function classifyAuditEvidenceError(error: unknown): Promise<AuditEvidenceError> {
  if (error instanceof AuditIncompleteDownloadError) {
    return { kind: 'incomplete-download', code: null, correlationId: null };
  }
  if (!isRecord(error)) return { kind: 'unknown', code: null, correlationId: null };
  const response = error.response;
  if (!isRecord(response)) {
    return { kind: 'network', code: null, correlationId: null };
  }
  const code = envelopeCode(await readBody(response.data));
  return {
    kind: kindForCode(code),
    code,
    correlationId: headerValue(response.headers, 'x-request-id'),
  };
}
