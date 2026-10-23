import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { LeaveRequestQueryDto } from './dto/leave-request-query.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import {
  STAFF_INCLUDE,
  projectRequest,
  type LeaveReader,
} from './leave-projection.helper';

async function leaveRequestPage(
  prisma: PrismaService,
  where: Prisma.staff_leave_requestsWhereInput,
  query: LeaveRequestQueryDto,
  reader: LeaveReader,
) {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const cursor = decodeCreatedAtCursor(query.after);
  const [rows, total] = await Promise.all([
    prisma.staff_leave_requests.findMany({
      where,
      include: STAFF_INCLUDE,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(cursor),
    }),
    prisma.staff_leave_requests.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  return {
    data: page.data.map((row) => projectRequest(row, reader)),
    meta: page.meta,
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
  organizationId: string,
  query: LeaveRequestQueryDto,
  reader: LeaveReader,
) {
  const where: Prisma.staff_leave_requestsWhereInput = {
    staff_id: staffId,
    tenant_id: tenantId,
    organization_id: organizationId,
  };
  if (query.status) where.status = query.status;
  return leaveRequestPage(prisma, where, query, reader);
}

/**
 * Confidential evidence of one request. Only the requester, the designated
 * decider or a recorded decider of that request may read it; everyone else is
 * told the request does not exist. The designated and past deciders are
 * re-checked against their CURRENT authority: they must still manage the
 * request's leaf, so a revoked or moved manager loses the evidence. The read is
 * itself audited, and a failed audit write denies the read (fail closed).
 */
export async function readLeaveEvidence(
  prisma: PrismaService,
  tenantId: string,
  requestId: string,
  reader: LeaveReader,
  scope: ManagedScope,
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
  // A head with no leaf is never a grant: it is answered like a missing one.
  const leaf = head?.organization_id;
  if (!head || !leaf) throw new NotFoundException('Leave request not found');
  const requester =
    reader.ownStaffId !== null && head.staff_id === reader.ownStaffId;
  const managesLeaf = scope.leaves.includes(leaf);
  const designated =
    managesLeaf && head.designated_decider_user_id === reader.userId;
  // A recorded decider is someone who actually decided (approved, partly
  // approved or rejected). A cancellation is not a decision: whoever merely
  // cancelled, owner or manager, gains no access to the confidential evidence.
  const recorded =
    !requester && !designated && managesLeaf
      ? await prisma.leave_decisions.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: leaf,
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
    where: {
      tenant_id: tenantId,
      organization_id: leaf,
      leave_request_id: head.id,
    },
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
