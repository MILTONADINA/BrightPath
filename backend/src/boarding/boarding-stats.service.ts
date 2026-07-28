import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BoardingStatsService {
  constructor(private prisma: PrismaService) {}

  // ========== STATS ==========
  async getBoardingStats(tenantId: string) {
    const [
      totalDormitories,
      totalRooms,
      totalBeds,
      occupiedBeds,
      pendingExeats,
      onExeat,
    ] = await Promise.all([
      this.prisma.dormitories.count({ where: { tenant_id: tenantId } }),
      this.prisma.dormitory_rooms.count({
        where: { dormitories: { tenant_id: tenantId } },
      }),
      this.prisma.dormitory_rooms.aggregate({
        where: { dormitories: { tenant_id: tenantId } },
        _sum: { capacity: true },
      }),
      this.prisma.bed_allocations.count({
        // Canonical occupancy status written by allocateBed (R7-15) — counting
        // 'active' (never written) made occupiedBeds/occupancyRate always 0.
        where: { tenant_id: tenantId, status: 'occupied' },
      }),
      this.prisma.exeat_requests.count({
        // Exeat history is retained when a student is withdrawn; dashboard
        // counters are a live roster and must not keep counting that history.
        where: {
          tenant_id: tenantId,
          status: 'pending',
          students: { deleted_at: null },
        },
      }),
      this.prisma.exeat_requests.count({
        where: {
          tenant_id: tenantId,
          status: 'approved',
          sign_in_time: null,
          students: { deleted_at: null },
        },
      }),
    ]);

    const totalCapacity = totalBeds._sum?.capacity ?? 0;
    const occupancyRate =
      totalCapacity > 0 ? (occupiedBeds / totalCapacity) * 100 : 0;

    return {
      totalDormitories,
      totalRooms,
      totalCapacity,
      occupiedBeds,
      availableBeds: totalCapacity - occupiedBeds,
      occupancyRate: Math.round(occupancyRate * 10) / 10,
      pendingExeats,
      studentsOnExeat: onExeat,
    };
  }
}
