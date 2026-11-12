/**
 * Feature 41 FR-006 support: turn what backendApi (axios) produced into the
 * status-free ResponseLike that outcomeFromResponse classifies by `code`.
 *
 * The platform error envelope (backend/src/common/filters/http-exception.filter.ts)
 * is `{ success: false, data: null, error: { code, message }, meta }`, while
 * the feature 41 table and some guards use a flat `{ statusCode, error, code,
 * message }`. Both shapes are normalised to a flat `{ code }` so codeOfBody
 * reads them. HTTP status is never read here.
 */
import type { ResponseLike } from '@/components/states/view-state';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/** The registered code of a platform body in either envelope shape. */
export function codeFromPlatformBody(body: unknown): string | undefined {
  if (!isRecord(body)) return undefined;
  if (typeof body.code === 'string' && body.code.length > 0) return body.code;
  const nested = body.error;
  if (isRecord(nested) && typeof nested.code === 'string' && nested.code.length > 0) {
    return nested.code;
  }
  return undefined;
}

/** Normalise a body so that `code` (when present) is top-level. */
export function normalisePlatformBody(body: unknown): unknown {
  const code = codeFromPlatformBody(body);
  if (!code) return body;
  return isRecord(body) ? { ...body, code } : { code };
}

/**
 * An axios-style rejection. No `response` means the request may or may not
 * have reached the server: a transport failure (indeterminate for a mutation).
 */
export function responseLikeFromError(error: unknown): ResponseLike {
  if (!isRecord(error)) return { kind: 'transport_failure' };
  const response = error.response;
  if (!isRecord(response)) return { kind: 'transport_failure' };
  return { kind: 'response', ok: false, body: normalisePlatformBody(response.data) };
}

/** A resolved response (2xx). A 2xx may still carry OUTCOME.STATE.INDETERMINATE. */
export function responseLikeFromSuccess(data: unknown): ResponseLike {
  return { kind: 'response', ok: true, body: normalisePlatformBody(data) };
}
