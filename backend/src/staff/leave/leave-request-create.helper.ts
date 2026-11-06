import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * deriveLeaveDays — server-authoritative leave-day count for a [start, end]
 * span (R92). The client-supplied `total_days` is untrusted: it is decoupled
 * from the dates, so a request could carry total_days=1 for a 30-day window to
 * dodge the balance check (and persist a fraudulent count). This rejects an
 * inverted window (end < start) and returns the INCLUSIVE calendar-day count of
 * the span — both bounds count as a day off — which the caller uses for the
 * balance check AND the persisted row.
 */
export function deriveLeaveDays(start: string, end: string): number {
  const startDate = new Date(start);
  const endDate = new Date(end);
  if (
    Number.isNaN(startDate.getTime()) ||
    Number.isNaN(endDate.getTime()) ||
    startDate.getUTCFullYear() < 1 ||
    endDate.getUTCFullYear() < 1
  ) {
    throw new BadRequestException('Invalid leave dates');
  }
  if (endDate < startDate) {
    throw new BadRequestException(
      'Leave end date must not be before start date',
    );
  }
  // Normalise to UTC midnight so DST / sub-day offsets cannot skew the count.
  // setUTCHours, not Date.UTC(y, m, d): Date.UTC maps years 0-99 to 1900-1999.
  const startDay = new Date(startDate);
  startDay.setUTCHours(0, 0, 0, 0);
  const endDay = new Date(endDate);
  endDay.setUTCHours(0, 0, 0, 0);
  return Math.round((endDay.getTime() - startDay.getTime()) / MS_PER_DAY) + 1;
}

/**
 * buildLeaveRequestCreateData — maps a validated CreateLeaveRequestDto onto an
 * EXPLICIT, allowlisted Prisma create payload for staff_leave_requests (R35-02).
 *
 * The previous `...createDto` spread leaked the DTO's `attachment_url` wire
 * field straight into Prisma.create(). staff_leave_requests has NO
 * attachment_url column — the real column is `supporting_document_url` — so
 * Prisma threw `Unknown argument 'attachment_url'` (500) on the @SkipRoles
 * POST /staff/leave/requests path, and the supporting-document feature was
 * silently dead even when omitted. The wire field stays `attachment_url`
 * (portal + Dart SDK contract is unchanged); it is remapped to the real column
 * here. No raw spread, so no future DTO-only field can reach the writer.
 */
export function buildLeaveRequestCreateData(
  dto: CreateLeaveRequestDto,
): Prisma.staff_leave_requestsUncheckedCreateInput {
  return {
    tenant_id: dto.tenant_id,
    staff_id: dto.staff_id,
    leave_type: dto.leave_type,
    start_date: dto.start_date,
    end_date: dto.end_date,
    total_days: dto.total_days,
    reason: dto.reason,
    supporting_document_url: dto.attachment_url ?? null,
    status: LeaveStatus.PENDING,
    updated_at: new Date(),
  };
}
