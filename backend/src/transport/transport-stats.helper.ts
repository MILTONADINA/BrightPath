import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTransportReadOrganizationWhere,
  TRANSPORT_STATS_ROLES,
} from './transport-read-organization-scope.helper';

// justified: these are wire-shape COUNTS (totalVehicles/totalStops/…), not money
// columns. The single monetary field, `monthlyRevenue`, is an already-summed
// display total derived from @db.Decimal via Number() below — it is never written
// back to the database, so it does not need Decimal precision on the wire.
export interface TransportStatsResult {
  totalVehicles: number;
  activeVehicles: number;
  totalDrivers: number;
  activeDrivers: number;
  totalRoutes: number;
  activeRoutes: number;
  studentsUsingTransport: number;
  totalStops: number;
  totalStudents: number;
  monthlyRevenue: number;
  currency: string;
}

/**
 * GET /transport/stats.
 *
 * Extracted out of TransportAssignmentsService so the money maths fits without
 * pushing that file over the 200-line service cap.
 *
 * Why this grew: the portal's four transport tiles read `totalStops`,
 * `totalStudents` and `monthlyRevenue`, and the handler returned none of them —
 * all seven awaited queries were `.count()` calls. `undefined || 0` made the
 * "Monthly Revenue" tile render a constant "KES 0K" beside a populated routes
 * table, which reads as "this school earns nothing from transport" rather than
 * "not measured". Every tile the page renders is measured here now.
 */
export async function computeTransportStats(
  prisma: PrismaService,
  tenantId: string,
  actorUserId: string,
): Promise<TransportStatsResult> {
  const organizationWhere = await resolveTransportReadOrganizationWhere(
    prisma,
    tenantId,
    actorUserId,
    TRANSPORT_STATS_ROLES,
  );
  const routeWhere = { tenant_id: tenantId, ...organizationWhere };
  const [
    totalVehicles,
    activeVehicles,
    totalDrivers,
    activeDrivers,
    totalRoutes,
    activeRoutes,
    totalAssignments,
    totalStops,
    activeRouteFees,
    activeAssignmentsByRoute,
    tenant,
  ] = await Promise.all([
    prisma.transport_vehicles.count({ where: routeWhere }),
    prisma.transport_vehicles.count({
      where: { ...routeWhere, status: 'active' },
    }),
    prisma.transport_drivers.count({ where: routeWhere }),
    prisma.transport_drivers.count({
      where: { ...routeWhere, status: 'active' },
    }),
    prisma.transport_routes.count({ where: routeWhere }),
    prisma.transport_routes.count({
      where: { ...routeWhere, is_active: true },
    }),
    prisma.transport_assignments.count({
      where: {
        tenant_id: tenantId,
        is_active: true,
        transport_routes: routeWhere,
      },
    }),
    // route_stops.tenant_id is NULLABLE (schema.prisma:3993), so counting on it
    // directly silently drops legacy rows. Scope through the parent route, whose
    // tenant_id is NOT NULL — Prisma bypasses RLS, so this WHERE is the only
    // isolation on this path.
    prisma.route_stops.count({
      where: { transport_routes: routeWhere },
    }),
    prisma.transport_routes.findMany({
      // prisma-scan-allow-unbounded: monthly revenue is the SUM over EVERY
      // active route, so a `take` would silently understate it — the one
      // failure mode this tile exists to avoid. The set is hard-bounded by the
      // tenant's own route table (a school runs tens of routes, not thousands)
      // and only two columns are selected.
      where: { ...routeWhere, is_active: true },
      select: { id: true, monthly_fee: true },
    }),
    prisma.transport_assignments.groupBy({
      by: ['route_id'],
      where: {
        tenant_id: tenantId,
        is_active: true,
        transport_routes: routeWhere,
      },
      _count: { _all: true },
    }),
    prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { currency: true },
    }),
  ]);

  // monthly_fee is @db.Decimal(10,2) — Prisma hands back a Decimal that
  // serialises to a JSON STRING, so `+` on it concatenates. Number() per row.
  const feeByRoute = new Map(
    activeRouteFees.map((route) => [route.id, Number(route.monthly_fee ?? 0)]),
  );
  const revenue = activeAssignmentsByRoute.reduce((sum, group) => {
    // Assignments pointing at a DEACTIVATED route are deliberately skipped: an
    // inactive route bills nobody, so counting its fee would overstate revenue.
    const routeFee = feeByRoute.get(group.route_id);
    return routeFee === undefined ? sum : sum + routeFee * group._count._all;
  }, 0);

  return {
    totalVehicles,
    activeVehicles,
    totalDrivers,
    activeDrivers,
    totalRoutes,
    activeRoutes,
    studentsUsingTransport: totalAssignments,
    totalStops,
    // Same figure as studentsUsingTransport under a second name because the
    // portal tile binds `totalStudents`; renaming the wire key would break the
    // "Students Using" tile that already reads the old one.
    totalStudents: totalAssignments,
    // Round to cents — fee * count on a 2dp Decimal can land on 12345.600000001.
    monthlyRevenue: Math.round(revenue * 100) / 100,
    // Money is per tenant AND per currency; tenants.currency is VARCHAR(3)
    // DEFAULT 'KES' per ROW (schema.prisma:4946). The portal used to hardcode
    // the "KES" prefix, mislabelling every non-Kenyan tenant's figures.
    currency: tenant?.currency ?? 'KES',
  };
}
