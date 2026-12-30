/**
 * Round 1b AE-U2 / INV-SEC-124: a request refused by a guard (throttler,
 * login budget, abuse budget) never reaches an interceptor, so the structured
 * HTTP log never saw it; only the proxy log did. The global exception filter
 * is the one place every refusal passes, so it writes one line per rate-limit
 * or budget refusal into the backend's own log.
 *
 * The line names the status, the stable error code, the method and the ROUTE
 * TEMPLATE (never the raw URL, so an id or token in a path cannot leak) and
 * the request id. It never carries a body field, header value, credential,
 * identifier or client address (FR-008 log redaction).
 */
import type { Logger } from '@nestjs/common';

const REFUSAL_STATUSES: ReadonlySet<number> = new Set([429]);
const SAFE_TOKEN = /^[A-Za-z0-9._:-]{1,80}$/;

interface RefusedRequest {
  method?: string;
  route?: { path?: unknown } | null;
  requestId?: unknown;
  headers?: Record<string, unknown>;
}

function safe(value: unknown, fallback: string): string {
  return typeof value === 'string' && SAFE_TOKEN.test(value) ? value : fallback;
}

/** The log line for a refusal, or null when this status is not a refusal. */
export function refusalLogLine(
  request: RefusedRequest,
  status: number,
  code: string,
): string | null {
  if (!REFUSAL_STATUSES.has(status)) return null;
  const template =
    typeof request.route?.path === 'string' ? request.route.path : 'unrouted';
  const requestId = safe(
    request.requestId ?? request.headers?.['x-request-id'],
    'none',
  );
  return `request refused: status=${status} code=${safe(code, 'unknown')} method=${safe(request.method, 'unknown')} route=${template.slice(0, 120)} requestId=${requestId}`;
}

export function logRefusal(
  logger: Pick<Logger, 'warn'>,
  request: RefusedRequest,
  status: number,
  code: string,
): void {
  const line = refusalLogLine(request, status, code);
  if (line !== null) logger.warn(line);
}
