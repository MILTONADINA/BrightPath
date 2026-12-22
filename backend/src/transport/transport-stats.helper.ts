import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  resolveTransportReadOrganizationWhere,
  TRANSPORT_STATS_ROLES,
} from './transport-read-organization-scope.helper';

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
  /** Exact fixed-decimal money string; never an IEEE-754 number. */
  monthlyRevenue: string;
  /** Canonical tenant currency, or null when the source row cannot name it. */
  currency: string | null;
}

function canonicalCurrency(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const normalized = value.trim().toUpperCase();
  return /^[A-Z]{3}$/.test(normalized) ? normalized : null;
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
      where: {
        transport_routes: { tenant_id: tenantId, ...organizationWhere },
      },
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

  // monthly_fee is @db.Decimal(10,2). Keep both multiplication and addition in
  // Decimal, then serialize the aggregate as a fixed-decimal wire string.
  // Crossing through Number here used to turn 0.10 * 3 into
  // 0.30000000000000004 before Math.round attempted to repair it.
  const feeByRoute = new Map(
    activeRouteFees.map((route) => [
      route.id,
      new Prisma.Decimal(route.monthly_fee ?? 0),
    ]),
  );
  const revenue = activeAssignmentsByRoute.reduce((sum, group) => {
    // Assignments pointing at a DEACTIVATED route are deliberately skipped: an
    // inactive route bills nobody, so counting its fee would overstate revenue.
    const routeFee = feeByRoute.get(group.route_id);
    return routeFee === undefined
      ? sum
      : sum.plus(routeFee.times(group._count._all));
  }, new Prisma.Decimal(0));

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
    monthlyRevenue: revenue.toFixed(2),
    // Money is per tenant AND per currency. A missing or malformed source must
    // remain unavailable; inventing KES here would relabel every non-KES total.
    currency: canonicalCurrency(tenant?.currency),
  };
}
