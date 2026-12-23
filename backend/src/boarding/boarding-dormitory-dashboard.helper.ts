import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  boardingBedAllocationWhere,
  boardingDormitoryWhere,
  boardingStudentWhere,
} from './boarding-organization-scope.helper';

export const DORMITORY_DASHBOARD_NOTICE =
  'App supports, does not replace, physical safeguarding procedure.';

/**
 * US-06.1 / FR-001 (BP-BOARDING-CUSTODY-001): the dormitory dashboard shows
 * counts and statuses only. Each figure is a COUNT or a fixed status label read
 * by an explicit select; no learner name, welfare, health, conduct or contact
 * field is selected, so none can reach the response.
 */
export async function getDormitoryDashboard(
  prisma: PrismaService,
  tenantId: string,
  dormitoryId: string,
  scope: ActorOrganizationScope,
) {
  const dormitory = await prisma.dormitories.findFirst({
    where: { id: dormitoryId, ...boardingDormitoryWhere(tenantId, scope) },
    select: { id: true, name: true, capacity: true },
  });
  if (!dormitory) throw new NotFoundException('Dormitory not found');

  const liveStudents = boardingStudentWhere(tenantId, scope);
  const placedHere = {
    status: 'occupied',
    dormitory_id: dormitoryId,
    ...boardingBedAllocationWhere(tenantId, scope),
  };
  const leaveForPlaced = {
    tenant_id: tenantId,
    students: {
      ...liveStudents,
      bed_allocations: {
        some: {
          tenant_id: tenantId,
          dormitory_id: dormitoryId,
          status: 'occupied',
        },
      },
    },
  };
  // A learner is away only after a recorded departure (status 'departed');
  // approved leave that has not departed is still in custody here, and a
  // returned leave is closed. Overdue is a departed leave past its return time.
  const now = new Date();
  const [rooms, placements, pendingLeave, openLeave, overdueLeave] =
    await Promise.all([
      prisma.dormitory_rooms.count({
        where: {
          dormitory_id: dormitoryId,
          tenant_id: tenantId,
          dormitories: boardingDormitoryWhere(tenantId, scope),
        },
      }),
      prisma.bed_allocations.count({ where: placedHere }),
      prisma.exeat_requests.count({
        where: { ...leaveForPlaced, status: 'pending' },
      }),
      prisma.exeat_requests.count({
        where: { ...leaveForPlaced, status: 'departed', sign_in_time: null },
      }),
      prisma.exeat_requests.count({
        where: {
          ...leaveForPlaced,
          status: 'departed',
          sign_in_time: null,
          leave_end: { lt: now },
        },
      }),
    ]);

  return {
    dormitory_id: dormitory.id,
    name: dormitory.name,
    notice: DORMITORY_DASHBOARD_NOTICE,
    counts: {
      capacity: dormitory.capacity,
      rooms,
      placements,
      pending_leave_requests: pendingLeave,
      leave_not_returned: openLeave,
      overdue_not_arrived: overdueLeave,
    },
    // Presence is only what an observation records (FR-013); until US-06.3
    // adds an observation source every placed learner is NOT_RECORDED.
    physical_state_counts: { NOT_RECORDED: placements },
  };
}
