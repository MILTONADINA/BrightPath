import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import type { PrincipalApprovalsPageQueryDto } from './dto/principal-approvals-page.dto';
import type { PendingLeaveRequest } from './principal-approvals-list.service';

export const APPROVALS_DEFAULT_LIMIT = 25;
export const APPROVALS_MAX_LIMIT = 100;

/**
 * Keyset window for an approvals list: one extra row tells the page whether
 * more follow. The limit is clamped to 100 here as well as by the DTO, so a
 * caller that bypasses validation still cannot read an unbounded page.
 */
export function approvalsWindow(query: PrincipalApprovalsPageQueryDto) {
  const limit = Math.min(
    Math.max(query.limit ?? APPROVALS_DEFAULT_LIMIT, 1),
    APPROVALS_MAX_LIMIT,
  );
  return {
    limit,
    args: {
      take: limit + 1,
      orderBy: [{ created_at: 'desc' as const }, { id: 'desc' as const }],
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    },
  };
}

/** Category and dates only; a missing status reads as the pending queue it came from. */
export function toPendingLeaveRequest(
  r: Omit<PendingLeaveRequest, 'status' | 'staff'> & {
    status: string | null;
    staff: { profiles: { full_name: string | null } | null } | null;
  },
): PendingLeaveRequest {
  return {
    id: r.id,
    start_date: r.start_date,
    end_date: r.end_date,
    leave_type: r.leave_type,
    reason_category: r.reason_category,
    status: r.status ?? 'pending',
    created_at: r.created_at,
    staff: r.staff
      ? {
          profiles: r.staff.profiles
            ? { full_name: r.staff.profiles.full_name ?? '' }
            : null,
        }
      : null,
  };
}
