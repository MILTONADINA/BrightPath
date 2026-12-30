/**
 * Round 1b AE-02 / INV-SEC-124: one authenticated principal producing many
 * "not found" or "forbidden" answers on id-addressed reads inside a short
 * window is an enumeration pattern. These are the thresholds and the
 * predicates; the interceptor counts, the recorder writes the signal.
 *
 * Detection only: nothing here blocks a request, so legitimate list paging
 * (which answers 200) and an occasional stale link are never refused.
 */
export const ENUMERATION_MISS_THRESHOLD = 30;
export const ENUMERATION_WINDOW_MS = 60_000;
export const ENUMERATION_EVENT_TYPE = 'enumeration_suspected';
export const ENUMERATION_THROTTLER = 'enumeration-misses';

/** Misses that count: the record is absent or not visible to the caller. */
export function isEnumerationMissStatus(status: number): boolean {
  return status === 404 || status === 403;
}

interface RouteLike {
  method?: string;
  route?: { path?: unknown } | null;
}

/** GET on a route template with a `:param` segment (an id-addressed read). */
export function isIdAddressedRead(req: RouteLike): boolean {
  const template = req.route?.path;
  return (
    req.method === 'GET' &&
    typeof template === 'string' &&
    template.split('/').some((segment) => segment.startsWith(':'))
  );
}

/** The verified principal and tenant, or null when the caller is anonymous. */
export function enumerationPrincipal(req: {
  user?: { sub?: unknown; tenant_id?: unknown } | null;
}): { sub: string; tenantId: string } | null {
  const sub = req.user?.sub;
  const tenantId = req.user?.tenant_id;
  return typeof sub === 'string' &&
    sub.length > 0 &&
    typeof tenantId === 'string' &&
    tenantId.length > 0
    ? { sub, tenantId }
    : null;
}
