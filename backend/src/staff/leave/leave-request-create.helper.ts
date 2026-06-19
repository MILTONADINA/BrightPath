import { Prisma } from '@prisma/client';
import {
  CreateLeaveRequestDto,
  LeaveStatus,
} from './dto/create-leave-request.dto';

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
