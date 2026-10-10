import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { toDbDate } from '../../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import { CreateLeaveRequestDto } from './dto/create-leave-request.dto';
import { LeaveStatus } from './dto/create-leave-request.dto';
import {
  STAFF_INCLUDE,
  projectRequest,
  type LeaveReader,
} from './leave-projection.helper';

// R71-05: an existing OPEN (pending) leave request for the same staff + type +
// span — the legacy idempotency key for createRequest when the caller sends no
// intent_id. Without it a double-submit / offline replay files a 2nd PENDING
// request that an approver could double-approve.
export function findOpenLeaveRequest(
  prisma: PrismaService,
  tenantId: string,
  staffId: string,
  dto: CreateLeaveRequestDto,
) {
  return prisma.staff_leave_requests.findFirst({
    where: {
      tenant_id: tenantId,
      staff_id: staffId,
      leave_type: dto.leave_type,
      start_date: toDbDate(dto.start_date.slice(0, 10)),
      end_date: toDbDate(dto.end_date.slice(0, 10)),
      status: LeaveStatus.PENDING,
    },
  });
}

const INVALID_CURSOR = 'Invalid pagination cursor';

/** Cursor of the first row not yet returned (compatible with the shared helper). */
function encodeCursor(id: string): string {
  return Buffer.from(
    JSON.stringify({ version: 3, id, position: 'at' }),
  ).toString('base64url');
}

function decodeCursor(
  after?: string,
): { id: string; inclusive: boolean } | null {
  if (!after) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(after, 'base64url').toString('utf8'),
    ) as { version?: unknown; id?: unknown; position?: unknown };
    if (typeof parsed.id !== 'string' || parsed.id.length === 0) {
      throw new Error(INVALID_CURSOR);
    }
    if (parsed.version === 3 && parsed.position === 'at') {
      return { id: parsed.id, inclusive: true };
    }
    if (parsed.version === 2) return { id: parsed.id, inclusive: false };
    throw new Error(INVALID_CURSOR);
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

async function leaveRequestPage(
  prisma: PrismaService,
  where: Prisma.staff_leave_requestsWhereInput,
  query: LeaveRequestQueryDto,
  reader: LeaveReader,
) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const cursor = decodeCursor(query.after);
  const [rows, total] = await Promise.all([
    prisma.staff_leave_requests.findMany({
      where,
      include: STAFF_INCLUDE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...(cursor
        ? { cursor: { id: cursor.id }, skip: cursor.inclusive ? 0 : 1 }
        : {}),
    }),
    prisma.staff_leave_requests.count({ where }),
  ]);
  const page = rows.slice(0, limit);
  const next = rows.length > limit ? rows[limit] : undefined;
  return {
    data: page.map((row) => projectRequest(row, reader)),
    meta: {
      total,
      limit,
      hasMore: next !== undefined,
      nextCursor: next ? encodeCursor(next.id) : null,
    },
  };
}

/** The leaves a manager may read: only leaves they hold a role in (never NULL). */
export interface ManagedScope {
  leaves: string[];
}

/**
 * Keyset-paged queue for managers: category and dates, never the reason. A
 * manager sees only the leaf schools they hold a role in (Prisma bypasses RLS,
 * so the leaf predicate is explicit and never widened); a caller who manages
 * none, including one with only NULL-scope role rows, sees an empty queue.
 */
export function findAllLeaveRequests(
  prisma: PrismaService,
  tenantId: string,
  query: LeaveRequestQueryDto,
  reader: LeaveReader,
  scope: ManagedScope,
) {
  const where: Prisma.staff_leave_requestsWhereInput = {
    tenant_id: tenantId,
    organization_id: { in: scope.leaves },
  };
  if (query.status) where.status = query.status;
  return leaveRequestPage(prisma, where, query, reader);
}

export function findLeaveRequestsByStaff(
  prisma: PrismaService,
  staffId: string,
  tenantId: string,
  query: LeaveRequestQueryDto,
  reader: LeaveReader,
) {
  return leaveRequestPage(
    prisma,
    { staff_id: staffId, tenant_id: tenantId },
    query,
    reader,
  );
}

/**
 * Confidential evidence of one request. Only the requester, the designated
 * decider or a recorded decider of that request may read it; everyone else is
 * told the request does not exist. The read is itself audited, and a failed
 * audit write denies the read (fail closed).
 */
export async function readLeaveEvidence(
  prisma: PrismaService,
  tenantId: string,
  requestId: string,
  reader: LeaveReader,
) {
  const head = await prisma.staff_leave_requests.findFirst({
    where: { id: requestId, tenant_id: tenantId },
    select: {
      id: true,
      staff_id: true,
      organization_id: true,
      designated_decider_user_id: true,
    },
  });
  if (!head) throw new NotFoundException('Leave request not found');
  const requester =
    reader.ownStaffId !== null && head.staff_id === reader.ownStaffId;
  const designated = head.designated_decider_user_id === reader.userId;
  // A recorded decider is someone who actually decided (approved, partly
  // approved or rejected). A cancellation is not a decision: whoever merely
  // cancelled, owner or manager, gains no access to the confidential evidence.
  const recorded =
    !requester && !designated
      ? await prisma.leave_decisions.findFirst({
          where: {
            tenant_id: tenantId,
            leave_request_id: head.id,
            decided_by: reader.userId,
            decision: { not: 'CANCELLED' },
          },
          select: { id: true },
        })
      : null;
  if (!requester && !designated && !recorded) {
    throw new NotFoundException('Leave request not found');
  }
  const evidence = await prisma.leave_evidence.findMany({
    where: { tenant_id: tenantId, leave_request_id: head.id },
    select: { category: true, evidence_ref: true, created_at: true },
    take: 10,
  });
  await prisma.audit_logs.create({
    data: {
      tenant_id: tenantId,
      user_id: reader.userId,
      action: 'leave.evidence.read',
      resource_type: 'staff_leave_request',
      resource_id: head.id,
      changes: { categories: evidence.map((e) => e.category) },
      status: 'success',
    },
  });
  return { leave_request_id: head.id, evidence };
}
