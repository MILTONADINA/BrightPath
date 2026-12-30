/**
 * Authorization-denial log line (INV-SEC-005, CLAUDE.md rule 8; feature 34
 * API Requirements: "A non-operator call returns 403 ... and writes one
 * authorization-denial log line carrying the route template, the denial
 * reason code and a request id only").
 *
 * The line never carries a principal, tenant, school, role list, raw URL
 * (which may embed identifiers) or parameter value.
 */
export interface DenialRequestShape {
  method?: string;
  baseUrl?: string;
  route?: { path?: unknown };
  requestId?: unknown;
  headers?: Record<string, unknown>;
}

const REQUEST_ID = /^[A-Za-z0-9._-]{1,128}$/;

export function denialRouteTemplate(req: DenialRequestShape): string {
  const path = typeof req.route?.path === 'string' ? req.route.path : null;
  if (!path) return 'unknown';
  const method =
    typeof req.method === 'string' ? req.method.toUpperCase() : 'UNKNOWN';
  return `${method} ${req.baseUrl ?? ''}${path}`;
}

export function denialRequestId(req: DenialRequestShape): string {
  const candidate = req.requestId ?? req.headers?.['x-request-id'];
  return typeof candidate === 'string' && REQUEST_ID.test(candidate)
    ? candidate
    : 'unknown';
}

export function authzDenialLogLine(
  req: DenialRequestShape,
  reason: string,
): string {
  return JSON.stringify({
    event: 'authz_denied',
    route: denialRouteTemplate(req),
    reason,
    request_id: denialRequestId(req),
  });
}
