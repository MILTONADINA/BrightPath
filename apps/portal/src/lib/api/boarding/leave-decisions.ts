/**
 * Boarding leave requests and human leave decisions (US-06.5, FR-005,
 * BP-BOARDING-LEAVE-APPROVE-001).
 *
 * A leave request grants nothing. Only an authorized approver's decision,
 * made against the custody snapshot the approver reviewed, changes the
 * request; a changed custody answers CUSTODY_CHANGED and forces a fresh review.
 * Appeal and correction write a new linked decision version; the original is
 * retained and its decider may not decide the review.
 */

import { backendApi } from '../backendApi';
import {
  boundedLimit,
  intentConfig,
  toBoardingPage,
  unwrapData,
  type BoardingPage,
  type MutationIntent,
} from './intent';

/** Leave statuses the backend writes on exeat_requests. */
export type LeaveStatus = 'pending' | 'approved' | 'rejected' | 'departed' | 'returned' | 'cancelled';

/** The leave row the backend returns (LeaveRequestResponseDto), reduced to what the screens use. */
export interface LeaveRequestRow {
  id: string;
  student_id: string;
  requested_by: string;
  leave_start: string;
  leave_end: string;
  reason: string;
  destination: string | null;
  status: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  sign_out_time: string | null;
  sign_in_time: string | null;
  custody_reviewed_at: string | null;
  appeal_reason: string | null;
  appealed_at: string | null;
  /**
   * Current decision version, when the backend projects it. Appeal and
   * correction need it as `base_version`; without it they stay disabled.
   */
  decision_version?: number | null;
  students?: {
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
  } | null;
}

/** Custody facts the approver reviews (CustodySnapshotDto). No names, ids or contacts. */
export interface LeaveCustodySnapshot {
  custody_snapshot_ref: string;
  guardian_count: number;
  guardian_links: {
    relationship: string;
    can_pickup: boolean;
    custody_rights_recorded: boolean;
  }[];
}

export interface LeaveRequestListParams {
  status?: LeaveStatus;
  studentId?: string;
  after?: string;
  limit?: number;
}

/** One bounded page of leave requests (GET /boarding/leave-requests, limit <= 100). */
export async function listLeaveRequests(
  params: LeaveRequestListParams = {},
): Promise<BoardingPage<LeaveRequestRow>> {
  const query: Record<string, string | number> = { limit: boundedLimit(params.limit) };
  if (params.status) query.status = params.status;
  if (params.studentId) query.studentId = params.studentId;
  if (params.after) query.after = params.after;
  const { data } = await backendApi.get('/boarding/leave-requests', { params: query });
  return toBoardingPage<LeaveRequestRow>(data);
}

/**
 * CreateExeatRequestDto, exactly. The DTO declares no `intent_id` (the global
 * whitelist would reject one), so the attempt is bound by the Idempotency-Key
 * header only. Contact numbers are not collected on this screen.
 */
export interface CreateLeaveRequestInput {
  student_id: string;
  leave_start: string;
  leave_end: string;
  reason: string;
  destination?: string;
}

export async function createLeaveRequest(
  input: CreateLeaveRequestInput,
  intent: MutationIntent,
): Promise<LeaveRequestRow> {
  const body: CreateLeaveRequestInput = {
    student_id: input.student_id,
    leave_start: input.leave_start,
    leave_end: input.leave_end,
    reason: input.reason,
    ...(input.destination ? { destination: input.destination } : {}),
  };
  const { data } = await backendApi.post('/boarding/leave-requests', body, intentConfig(intent));
  return unwrapData<LeaveRequestRow>(data);
}

/** Current custody snapshot digest for a leave (GET .../custody-snapshot). */
export async function fetchLeaveCustodySnapshot(leaveId: string): Promise<LeaveCustodySnapshot> {
  const { data } = await backendApi.get(
    `/boarding/leave-requests/${encodeURIComponent(leaveId)}/custody-snapshot`,
  );
  return unwrapData<LeaveCustodySnapshot>(data);
}

export interface DecideLeaveInput {
  decision: 'APPROVE' | 'REJECT';
  reason: string;
  /** Digest of the custody snapshot the approver reviewed. */
  custodySnapshotRef: string;
}

/** POST /boarding/leave-requests/:id/decision (DecideLeaveDto). */
export async function decideLeave(
  leaveId: string,
  input: DecideLeaveInput,
  intent: MutationIntent,
): Promise<LeaveRequestRow> {
  const body = {
    decision: input.decision,
    reason: input.reason,
    custody_snapshot_ref: input.custodySnapshotRef,
    intent_id: intent.intentId,
  };
  const { data } = await backendApi.post(
    `/boarding/leave-requests/${encodeURIComponent(leaveId)}/decision`,
    body,
    intentConfig(intent),
  );
  return unwrapData<LeaveRequestRow>(data);
}

export type LeaveReviewKind = 'appeal' | 'correction';

export interface ReviewLeaveInput {
  reason: string;
  /** Decision version the reviewer read; a newer one answers STALE_VERSION. */
  baseVersion: number;
}

/** POST /boarding/leave-decisions/:id/appeal | /correction (AppealLeaveDto / CorrectLeaveDto). */
export async function reviewLeaveDecision(
  leaveId: string,
  kind: LeaveReviewKind,
  input: ReviewLeaveInput,
  intent: MutationIntent,
): Promise<LeaveRequestRow> {
  const body = {
    reason: input.reason,
    base_version: input.baseVersion,
    intent_id: intent.intentId,
  };
  const { data } = await backendApi.post(
    `/boarding/leave-decisions/${encodeURIComponent(leaveId)}/${kind}`,
    body,
    intentConfig(intent),
  );
  return unwrapData<LeaveRequestRow>(data);
}
