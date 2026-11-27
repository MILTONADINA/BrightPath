import { NotFoundException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  boardingBedAllocationWhere,
  boardingDormitoryWhere,
} from './boarding-organization-scope.helper';
import {
  boardingPage,
  boardingPageArgs,
  type BoardingPageQuery,
} from './boarding-list-pagination.helper';
import { projectOccupancy } from './boarding-occupancy.helper';
import { PHYSICAL_STATE } from './boarding-physical-state.helper';

/**
 * BP-BOARDING-OCCUPANCY-001: the placed learners of one dormitory with the
 * latest physical observation for each. A learner with no observation is
 * NOT_RECORDED, never present or absent. Paged at most 100 per request.
 */
export async function listDormitoryOccupancy(
  prisma: PrismaService,
  tenantId: string,
  dormitoryId: string,
  query: BoardingPageQuery,
  scope: ActorOrganizationScope,
) {
  const dormitory = await prisma.dormitories.findFirst({
    where: { id: dormitoryId, ...boardingDormitoryWhere(tenantId, scope) },
    select: { id: true },
  });
  if (!dormitory) throw new NotFoundException('Dormitory not found');

  const where = {
    status: 'occupied',
    dormitory_id: dormitoryId,
    ...boardingBedAllocationWhere(tenantId, scope),
  };
  const { limit, cursor, skip } = boardingPageArgs(query);
  const [rows, total] = await Promise.all([
    prisma.bed_allocations.findMany({
      where,
      select: { id: true, student_id: true, created_at: true },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      ...(cursor ? { cursor: { id: cursor.id }, skip } : {}),
      take: limit + 1,
    }),
    prisma.bed_allocations.count({ where }),
  ]);
  const page = boardingPage(rows, limit, total);
  const occupancy = await projectOccupancy(
    prisma,
    tenantId,
    page.data.map((row) => row.student_id),
    scope,
  );
  return {
    ...page,
    data: page.data.map((row) => {
      const latest = occupancy.get(row.student_id);
      return {
        bed_allocation_id: row.id,
        learner_id: row.student_id,
        physical_state: latest?.state ?? PHYSICAL_STATE.NOT_RECORDED,
        location: latest?.location ?? null,
        observed_at: latest?.observed_at ?? null,
        observed_by: latest?.observed_by ?? null,
      };
    }),
  };
}
