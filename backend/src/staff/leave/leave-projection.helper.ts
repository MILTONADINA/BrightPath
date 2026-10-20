import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  formatDays,
  fromDbDate,
  projectLeaveRequest,
  type LeaveRow,
  type LeaveViewer,
} from '../../common/graph-work-and-leave-policy-helper';
import { PrismaService } from '../../prisma/prisma.service';
import { LeaveStatus } from './dto/create-leave-request.dto';

/**
 * What a leave request looks like to the person reading it (FR-012, SC-005).
 * One projection serves the queue, the per-staff list AND every response that
 * returns a request (create, decide, cancel): the minimum necessary fields for
 * the reader, never the raw table row, so internal bookkeeping (tenant, intent,
 * digest) and the confidential free text never leave through a side door.
 */

// R58: nest profiles so the staff name resolves on each returned request row.
export const STAFF_INCLUDE = {
  staff: {
    select: {
      id: true,
      staff_number: true,
      profiles: { select: { full_name: true } },
    },
  },
} satisfies Prisma.staff_leave_requestsInclude;

export type RequestRow = Prisma.staff_leave_requestsGetPayload<{
  include: typeof STAFF_INCLUDE;
}>;

/** Who is reading: their own staff row decides SELF, designation decides DECIDER. */
export interface LeaveReader {
  userId: string;
  ownStaffId: string | null;
}

/** A request row as the API shows it: calendar days and exact decimal days. */
export function plain(row: RequestRow): LeaveRow {
  return {
    id: row.id,
    staff_id: row.staff_id,
    staff: row.staff,
    leave_type: row.leave_type,
    reason_category: row.reason_category,
    start_date: fromDbDate(row.start_date),
    end_date: fromDbDate(row.end_date),
    status: row.status ?? LeaveStatus.PENDING,
    requested_days:
      row.requested_days?.toFixed(2) ?? formatDays(row.total_days * 100),
    decided_days: row.decided_days?.toFixed(2) ?? null,
    version: row.version,
    created_at: row.created_at,
    reason: row.reason,
    rejection_reason: row.rejection_reason,
    handover_notes: row.handover_notes,
    designated_decider_user_id: row.designated_decider_user_id,
  };
}

export function viewerOf(row: RequestRow, reader: LeaveReader): LeaveViewer {
  if (reader.ownStaffId !== null && row.staff_id === reader.ownStaffId)
    return 'SELF';
  if (row.designated_decider_user_id === reader.userId) return 'DECIDER';
  return 'MANAGER';
}

/** One request row, projected for its reader. */
export function projectRequest(row: RequestRow, reader: LeaveReader) {
  return projectLeaveRequest(plain(row), viewerOf(row, reader));
}

/**
 * Re-read a request the caller just created, decided or cancelled and project
 * it for them. The write paths return the raw head inside their transaction;
 * this is the only shape that may leave the service.
 */
export async function readProjectedRequest(
  prisma: Pick<PrismaService, 'staff_leave_requests'>,
  tenantId: string,
  organizationId: string,
  requestId: string,
  reader: LeaveReader,
) {
  const row = await prisma.staff_leave_requests.findFirst({
    where: {
      id: requestId,
      tenant_id: tenantId,
      OR: [{ organization_id: organizationId }, { organization_id: null }],
    },
    include: STAFF_INCLUDE,
  });
  if (!row) throw new NotFoundException('Leave request not found');
  return projectRequest(row, reader);
}
