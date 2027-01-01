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
import { opensByLink, SURFACE_BINDINGS, opensRoute } from './navOperationBindings';
import { isProjectionStale } from './capabilityProjectionStore';
import { portalRouteInBuild } from '@/routes/release-profile-routes';
import { grantMayLand, grantMayOpen } from './teacherEntries';

type Bindings = Readonly<Record<string, string>>;

/**
 * J081 AC1: a page a person's own record opens, not a grant or a label. The
 * server answers the id only for a live learner link, never in a
 * release-restricted runtime. Kept out of NAV_OPERATION_BINDINGS: the address
 * is ABSENT from the release profile and no binding may name one (G5.5).
 */
export const OWN_RECORD_BINDINGS: Bindings = Object.freeze({
  '/student/subject-options': 'academic.options.mine',
  // Feature 60 FR-031: answered only to a person with a current safety
  // responsibility at their acting school.
  '/admin/conduct/my-safety-measures': 'conduct.measure_responsibility.own_list',
});

/** Grant pages first, so a holder of a grant still lands on it. */
const ROUTE_OPENERS: Bindings = Object.freeze({ ...SURFACE_BINDINGS, ...OWN_RECORD_BINDINGS });

function admittedSet(projection: CapabilityProjection, nowMs: number): ReadonlySet<string> | null {
  if (projection.status !== 'ready' || isProjectionStale(projection, nowMs)) return null;
  return projection.admitted;
}

/** Does a ready projection admit at least one operation? */
export function projectionHasGrantedOperations(
  projection: CapabilityProjection,
  nowMs: number = Date.now()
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
  bindings: Bindings = ROUTE_OPENERS,
  nowMs: number = Date.now(),
): string | null {
  const admitted = admittedSet(projection, nowMs);
  if (!admitted) return null;
  for (const [route, operationId] of Object.entries(bindings)) {
    // A page about one record (a `:param` binding) is never a landing page.
    if (
      portalRouteInBuild(route) &&
      opensRoute(route, operationId, admitted) &&
      grantMayLand(route, admitted) &&
      !isPattern(route)
    )
      return route;
  }
  return null;
}

const isPattern = (route: string) => route.split('/').some((segment) => segment.startsWith(':'));

/**
 * A plain binding owns its route and every child. A binding with `:param`
 * segments (a page about one record, e.g. one enrolment's withdrawal) owns
 * exactly that page: each `:param` matches one non-empty segment, the other
 * segments must be equal and no child or sibling page is admitted.
 */
function routeOwns(root: string, path: string): boolean {
  const p = path.replace(/\/+$/, '') || '/';
  const r = root.replace(/\/+$/, '') || '/';
  if (!isPattern(r)) return p === r || p.startsWith(`${r}/`);
  const want = r.split('/');
  const got = p.split('/');
  return (
    want.length === got.length &&
    want.every((segment, i) => (segment.startsWith(':') ? got[i] !== '' : segment === got[i]))
  );
}

/** Pages no role label opens: only a live grant's own operation does (INV-AUTHZ-343). */
const GRANT_ONLY_ROUTES: readonly string[] = [
  '/platform-admin/administrator-invitations',
  '/platform-admin/feature-catalogue',
  // Feature 38 FR-015: no role label admits the named grant.
  '/transport/handover-authorities',
  '/platform-admin/tenants/provisioning/schema-variants',
  '/settings/locale-policy/schema-variants',
  // J081 AC1: the linked learner record opens it, never a label.
  '/student/subject-options',
  // Feature 60 FR-031: the person's own responsibility opens it, never a label.
  '/admin/conduct/my-safety-measures',
];

export function isGrantOnlyRoute(path: string): boolean {
  return GRANT_ONLY_ROUTES.some((root) => routeOwns(root, path));
}

/**
 * A `/platform-admin/` page that a ready, fresh projection admits. Every binding
 * under that prefix names an operation only a platform operator can hold
 * (INV-AUTHZ-343), so this is the operator's authority where it has no tenant.
 */
export function operatorPageAdmittedByGrant(
  path: string,
  projection: CapabilityProjection
): boolean {
  return path.startsWith('/platform-admin/') && routeAdmittedByGrant(path, projection);
}

/** Is `path` (or a child of) a bound route whose operation is admitted? */
export function routeAdmittedByGrant(
  path: string,
  projection: CapabilityProjection,
  bindings: Bindings = ROUTE_OPENERS,
  nowMs: number = Date.now(),
): boolean {
  const admitted = admittedSet(projection, nowMs);
  if (!admitted) return false;
  if (!portalRouteInBuild(path)) return false;
  if (opensByLink(admitted, (route) => routeOwns(route, path))) return true;
  return Object.entries(bindings).some(
    // P1-56: a withheld teaching route is not opened by its address either.
    ([route, operationId]) =>
      opensRoute(route, operationId, admitted) &&
      routeOwns(route, path) &&
      grantMayOpen(route, admitted)
  );
}
