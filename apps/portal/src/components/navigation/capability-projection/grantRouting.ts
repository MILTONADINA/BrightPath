/**
 * OWNER-GRANT-001 Option A: landing and route gating for a principal whose
 * authority is a live access grant (first-school-role.catalogue.ts) rather
 * than a legacy user_roles row.
 *
 * Pure presentation logic over the capability projection (GET
 * /me/capabilities). A route is offered only when its explicitly bound list A
 * operation (NAV_OPERATION_BINDINGS, the same binding the sidebar uses) is in
 * the admitted set of a ready, fresh projection. Role labels, rank and route
 * classification rows are not inputs. Loading, failed, stale or unavailable
 * projections admit nothing. The backend still authorizes every call.
 */
import type { CapabilityProjection } from './capabilityProjection.types';
import { NAV_OPERATION_BINDINGS } from './navOperationBindings';
import { isProjectionStale } from './capabilityProjectionStore';

type Bindings = Readonly<Record<string, string>>;

function admittedSet(projection: CapabilityProjection, nowMs: number): ReadonlySet<string> | null {
  if (projection.status !== 'ready' || isProjectionStale(projection, nowMs)) return null;
  return projection.admitted;
}

/** Does a ready projection admit at least one operation? */
export function projectionHasGrantedOperations(
  projection: CapabilityProjection,
  nowMs: number = Date.now(),
): boolean {
  const admitted = admittedSet(projection, nowMs);
  return admitted !== null && admitted.size > 0;
}

/**
 * The first bound route (in binding order) whose operation is admitted, or
 * null. This is the home of a grant-only principal.
 */
export function grantHomeRoute(
  projection: CapabilityProjection,
  bindings: Bindings = NAV_OPERATION_BINDINGS,
  nowMs: number = Date.now(),
): string | null {
  const admitted = admittedSet(projection, nowMs);
  if (!admitted) return null;
  for (const [route, operationId] of Object.entries(bindings)) {
    if (admitted.has(operationId)) return route;
  }
  return null;
}

function routeOwns(root: string, path: string): boolean {
  const p = path.replace(/\/+$/, '') || '/';
  const r = root.replace(/\/+$/, '') || '/';
  return p === r || p.startsWith(`${r}/`);
}

/** Is `path` (or a child of) a bound route whose operation is admitted? */
export function routeAdmittedByGrant(
  path: string,
  projection: CapabilityProjection,
  bindings: Bindings = NAV_OPERATION_BINDINGS,
  nowMs: number = Date.now(),
): boolean {
  const admitted = admittedSet(projection, nowMs);
  if (!admitted) return false;
  return Object.entries(bindings).some(
    ([route, operationId]) => admitted.has(operationId) && routeOwns(route, path),
  );
}
