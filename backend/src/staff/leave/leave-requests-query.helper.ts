import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LeaveStatus } from './dto/create-leave-request.dto';

// R58: nest profiles so the staff name resolves on each returned request row.
// Centralised so the (prettier-expanded) include block lives in ONE place
// instead of being duplicated across the list queries — which is what pushed
// the service over the 200-line god-file limit after a formatting pass.
const STAFF_INCLUDE = {
  staff: {
    select: {
      id: true,
      staff_number: true,
      profiles: { select: { full_name: true } },
    },
  },
} satisfies Prisma.staff_leave_requestsInclude;

export function findAllLeaveRequests(
  prisma: PrismaService,
  tenantId: string,
  status?: LeaveStatus,
) {
  const where: Prisma.staff_leave_requestsWhereInput = { tenant_id: tenantId };
  if (status) where.status = status;
  return prisma.staff_leave_requests.findMany({
    where,
    include: STAFF_INCLUDE,
    orderBy: { created_at: 'desc' },
    take: 100,
  });
}

export function findLeaveRequestsByStaff(
  prisma: PrismaService,
  staffId: string,
  tenantId: string,
) {
  return prisma.staff_leave_requests.findMany({
    where: { staff_id: staffId, tenant_id: tenantId },
    include: STAFF_INCLUDE,
    orderBy: { created_at: 'desc' },
    take: 100,
  });
}
