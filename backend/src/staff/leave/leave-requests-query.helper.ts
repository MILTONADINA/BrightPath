import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';
import { PaginationQueryDto } from '../../common/dto/pagination.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';

// R71-05: an existing OPEN (pending) leave request for the same staff + type +
// span — the idempotency key for createRequest. Without it a double-submit /
// offline replay files a 2nd PENDING request that an approver could
// double-approve, double-debiting the staff member's leave balance.
export function findOpenLeaveRequest(
  prisma: PrismaService,
  dto: CreateLeaveRequestDto,
) {
  return prisma.staff_leave_requests.findFirst({
    where: {
      tenant_id: dto.tenant_id,
      staff_id: dto.staff_id,
      leave_type: dto.leave_type,
      start_date: dto.start_date,
      end_date: dto.end_date,
      status: LeaveStatus.PENDING,
    },
  });
}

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
  query: PaginationQueryDto & { status?: LeaveStatus } = {},
) {
  const where: Prisma.staff_leave_requestsWhereInput = { tenant_id: tenantId };
  if (query.status) where.status = query.status;
  return leaveRequestPage(prisma, where, query);
}

export function findLeaveRequestsByStaff(
  prisma: PrismaService,
  staffId: string,
  tenantId: string,
  query: PaginationQueryDto = {},
) {
  return leaveRequestPage(
    prisma,
    { staff_id: staffId, tenant_id: tenantId },
    query,
  );
}

async function leaveRequestPage(
  prisma: PrismaService,
  where: Prisma.staff_leave_requestsWhereInput,
  query: PaginationQueryDto,
) {
  const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
  const [rows, total] = await Promise.all([
    prisma.staff_leave_requests.findMany({
      where,
      include: STAFF_INCLUDE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.staff_leave_requests.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
