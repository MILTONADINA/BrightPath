import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import {
  TRANSPORT_OPERATION_ROLES,
  authorizedTransportVehicleIds,
  resolveTransportOrganizationScope,
  transportOrganizationWhere,
} from './transport-read-organization-scope.helper';

/** Transport-officer dashboard headline counters (portal TransportOfficerStats). */
export interface TransportOfficerStats {
  totalVehicles: number;
  activeRoutes: number;
  todayTrips: number;
  needsService: number;
}

/**
 * Aggregates the transport-officer dashboard headline stats from the fleet
 * tables (transport_vehicles, transport_routes, transport_trips), all
 * tenant-scoped. `todayTrips` counts trips scheduled for the current day.
 */
@Injectable()
export class TransportOfficerStatsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Headline counters for the transport-officer dashboard. */
  async officerStats(userId: string): Promise<TransportOfficerStats> {
    const tenantId = await this.tenant(userId);
    if (!tenantId) throw new NotFoundException('No tenant for user');
    const [scope, vehicleIds] = await Promise.all([
      resolveTransportOrganizationScope(
        this.prisma,
        tenantId,
        userId,
        TRANSPORT_OPERATION_ROLES,
      ),
      authorizedTransportVehicleIds(
        this.prisma,
        tenantId,
        userId,
        TRANSPORT_OPERATION_ROLES,
      ),
    ]);

    // todayTrips must count the TENANT-LOCAL day (matching TransportTripsService
    // .today()) — a naive server-UTC boundary would count yesterday's/tomorrow's
    // trips for a non-UTC tenant near midnight, so the headline counter would
    // contradict the trip list on the same dashboard. trip_date is @db.Date.
    const localDate = await resolveTenantLocalDate(this.prisma, tenantId);
    const dayStart = new Date(localDate);
    const dayEnd = new Date(dayStart);
    dayEnd.setUTCDate(dayEnd.getUTCDate() + 1);
    const [totalVehicles, activeRoutes, needsService, todayTrips] =
      await Promise.all([
        this.prisma.transport_vehicles.count({
          where: { tenant_id: tenantId, ...transportOrganizationWhere(scope) }, // prettier-ignore
        }),
        this.prisma.transport_routes.count({
          where: { tenant_id: tenantId, is_active: true, ...transportOrganizationWhere(scope) }, // prettier-ignore
        }),
        this.prisma.transport_vehicles.count({
          // next_service_due is @db.Date: compare to tenant-local start-of-day
          // (dayStart), not a mid-day instant which is a wrong-day boundary.
          where: { tenant_id: tenantId, next_service_due: { lte: dayStart }, ...transportOrganizationWhere(scope) }, // prettier-ignore
        }),
        this.prisma.transport_trips.count({
          where: {
            tenant_id: tenantId,
            vehicle_id: { in: vehicleIds },
            trip_date: { gte: dayStart, lt: dayEnd },
          },
        }),
      ]);

    return { totalVehicles, activeRoutes, todayTrips, needsService };
  }
}
