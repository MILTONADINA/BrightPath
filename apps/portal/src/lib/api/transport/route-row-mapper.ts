import type { RouteStop, TransportRoute } from './routes';

/**
 * Normalises a raw backend `transport_routes` row onto the portal's
 * `TransportRoute` shape.
 *
 * The stops relation is named `route_stops` in schema.prisma (model
 * transport_routes) and TransportRoutesService includes it under that key in BOTH
 * read paths — `findAllRoutes` (`route_stops: { orderBy: { stop_order: 'asc' } }`)
 * and `findRouteById` (same). The portal's `TransportRoute` interface calls it
 * `stops`, and both fetchers returned the Prisma row verbatim.
 *
 * USER-VISIBLE: RouteStopsDialog reads `route?.stops || []`, so the Route Stops
 * dialog listed ZERO stops for every route and showed "No stops added yet". An
 * admin editing a real route saw an empty list and re-added stops that already
 * existed — creating duplicate stops on a live bus route (and the new stop's
 * server-side order is max+1, so the duplicates land at the END of the run, in
 * the wrong sequence).
 *
 * WHY ADDITIVE, not a rename: TransportDashboard.tsx already worked around this
 * by declaring `route_stops?: Array<{ id: string }>` locally (line 27) and
 * counting `r.route_stops?.length` for its "Total Stops" tile — off the SAME
 * fetcher. Deleting the wire key while adding `stops` would have zeroed that tile
 * while fixing the dialog. Both keys are present on the returned row.
 */

/** The relation as it arrives on the wire, before normalisation. */
export interface RawRouteFields {
  route_stops?: RouteStop[] | null;
  _count?: { transport_assignments?: number };
}

/** The normalised field the portal's `TransportRoute` shape expects. */
export interface MappedRouteFields {
  stops: RouteStop[];
  current_passengers: number | undefined;
}

/**
 * A route exactly as these endpoints put it on the wire: every `TransportRoute`
 * field except `stops`, plus the relations/aggregates Prisma includes. Declaring
 * it means the mapper's generic keeps the real column types instead of widening
 * them to `unknown`.
 */
export type RawRouteWireRow = Omit<TransportRoute, 'stops'> &
  RawRouteFields;

/** A mapped row: portal-facing `stops` AND the original `route_stops`. */
export type RouteRow = RawRouteWireRow & MappedRouteFields;

/** Convert one raw row: `route_stops` -> `stops` (never null, always an array). */
export function mapRouteRow<T extends RawRouteFields>(
  row: T,
): T & MappedRouteFields {
  // INV-CONTRACT-004 / INV-TRUTH-002: the backend list counts active
  // assignments whose student is not deleted (transport-routes-read.helper.ts:25).
  // A detail response without this aggregate has no measured occupancy.
  return {
    ...row,
    stops: row.route_stops ?? [],
    current_passengers: row._count?.transport_assignments,
  };
}

/**
 * Convert a list of raw rows. Tolerates a non-array body (an error envelope, a
 * 204, a proxy's HTML page) by returning [] rather than throwing inside a
 * react-query fetcher, which is what the call sites already assume.
 */
export function mapRouteRows<T extends RawRouteFields>(
  rows: T[],
): Array<T & MappedRouteFields> {
  return Array.isArray(rows) ? rows.map(mapRouteRow) : [];
}
