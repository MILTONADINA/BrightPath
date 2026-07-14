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
 * Aggregates the transport-officer dashboard headline stats from the existing
 * fleet tables (transport_vehicles, transport_routes), all tenant-scoped.
 *
 * `todayTrips` has no backing table (no transport_trips model exists in the
 * schema), so it is reported honestly as 0 rather than fabricated.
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
    const [totalVehicles, activeRoutes, needsService] = await Promise.all([
      this.prisma.transport_vehicles.count({
        where: { tenant_id: tenantId },
      }),
      this.prisma.transport_routes.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
      this.prisma.transport_vehicles.count({
        where: { tenant_id: tenantId, next_service_due: { lte: now } },
      }),
    ]);

    // No transport_trips table exists; trips cannot be counted — report 0 honestly.
    return { totalVehicles, activeRoutes, todayTrips: 0, needsService };
  }
}
