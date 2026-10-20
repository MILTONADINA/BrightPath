import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
} from '../common/keyset-pagination.helper';
import type { PrincipalApprovalsPageQueryDto } from './dto/principal-approvals-page.dto';

/** An assessment awaiting principal sign-off. */
export interface PendingAssessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: Date | null;
  is_published: boolean;
  created_at: Date;
  terms: { name: string } | null;
}

/**
 * A staff leave request awaiting approval: the leave category and dates only
 * (FR-012, SC-005). The free-text reason is the requester's and the deciding
 * manager's, never a dashboard widget's.
 */
export interface PendingLeaveRequest {
  id: string;
  start_date: Date;
  end_date: Date;
  leave_type: string;
  reason_category: string | null;
  status: string;
  /** Head version the approver reviews; sent back as `expected_version`. */
  version: number;
  created_at: Date;
  staff: { profiles: { full_name: string } | null } | null;
}

/** A recent tenant communication for the principal dashboard. */
export interface RecentCommunication {
  id: string;
  subject: string | null;
  channel: string;
  status: string;
  created_at: string | null;
  metadata: Record<string, unknown> | null;
}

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
    version: r.version,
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
