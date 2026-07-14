import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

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
    const empty: TransportOfficerStats = {
      totalVehicles: 0,
      activeRoutes: 0,
      todayTrips: 0,
      needsService: 0,
    };
    const tenantId = await this.tenant(userId);
    if (!tenantId) return empty;

    const now = new Date();
    const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const dayEnd = new Date(dayStart);
    dayEnd.setDate(dayEnd.getDate() + 1);
    const [totalVehicles, activeRoutes, needsService, todayTrips] =
      await Promise.all([
        this.prisma.transport_vehicles.count({
          where: { tenant_id: tenantId },
        }),
        this.prisma.transport_routes.count({
          where: { tenant_id: tenantId, is_active: true },
        }),
        this.prisma.transport_vehicles.count({
          where: { tenant_id: tenantId, next_service_due: { lte: now } },
        }),
        this.prisma.transport_trips.count({
          where: {
            tenant_id: tenantId,
            trip_date: { gte: dayStart, lt: dayEnd },
          },
        }),
      ]);

    return { totalVehicles, activeRoutes, todayTrips, needsService };
  }
}
