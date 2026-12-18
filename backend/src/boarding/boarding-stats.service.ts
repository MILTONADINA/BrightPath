import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  boardingBedAllocationWhere,
  boardingDormitoryWhere,
  boardingStudentWhere,
  TENANT_WIDE_BOARDING_SCOPE,
} from './boarding-organization-scope.helper';

@Injectable()
export class BoardingStatsService {
  constructor(private prisma: PrismaService) {}

  // ========== STATS ==========
  async getBoardingStats(
    tenantId: string,
    scope: ActorOrganizationScope = TENANT_WIDE_BOARDING_SCOPE,
  ) {
    const dormitoryWhere = boardingDormitoryWhere(tenantId, scope);
    const roomWhere = { tenant_id: tenantId, dormitories: dormitoryWhere };
    const liveStudentWhere = boardingStudentWhere(tenantId, scope);
    const [
      totalDormitories,
      totalRooms,
      totalBeds,
      occupiedBeds,
      pendingExeats,
      onExeat,
    ] = await Promise.all([
      this.prisma.dormitories.count({ where: dormitoryWhere }),
      this.prisma.dormitory_rooms.count({ where: roomWhere }),
      this.prisma.dormitory_rooms.aggregate({
        where: roomWhere,
        _sum: { capacity: true },
      }),
      this.prisma.bed_allocations.count({
        // Canonical occupancy status written by allocateBed (R7-15) — counting
        // 'active' (never written) made occupiedBeds/occupancyRate always 0.
        where: {
          status: 'occupied',
          ...boardingBedAllocationWhere(tenantId, scope),
        },
      }),
      this.prisma.exeat_requests.count({
        // Exeat history is retained when a student is withdrawn; dashboard
        // counters are a live roster and must not keep counting that history.
        where: {
          status: 'pending',
          tenant_id: tenantId,
          students: liveStudentWhere,
        },
      }),
      this.prisma.exeat_requests.count({
        where: {
          // Away on exeat means departed and not yet signed back in; an
          // approved leave that has not departed is still in custody.
          status: 'departed',
          sign_in_time: null,
          tenant_id: tenantId,
          students: liveStudentWhere,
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
