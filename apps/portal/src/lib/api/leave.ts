/**
 * Leave Management API Service
 *
 * Handles staff leave requests and balances.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllRows, unwrapPage } from './pagination';
import { intentBody } from './leave-intent';

const PAGE_LIMIT = 100;

// ============================================
// Types
// ============================================

/** Leave types a request may be filed with (CreateLeaveRequestDto). */
export type LeaveTypeCode = 'annual' | 'sick' | 'maternity' | 'paternity' | 'bereavement' | 'study' | 'unpaid' | 'other';

export type LeaveStatus = 'pending' | 'approved' | 'partially_approved' | 'rejected' | 'cancelled';

/**
 * LeaveRequestResponseDto (backend/openapi.json). Day counts are exact decimal
 * strings. The free-text `reason`, `rejection_reason`, `handover_notes` and
 * `designated_decider_user_id` are present only for the requester and the
 * designated decider; a manager receives the category and dates.
 */
export interface LeaveRequest {
  id: string;
  staff_id: string;
  staff?: { id: string; staff_number?: string | null; profiles?: { full_name?: string | null } | null } | null;
  created_at?: string;
  leave_type: string;
  reason_category?: string | null;
  start_date: string;
  end_date: string;
  status: LeaveStatus;
  requested_days?: string;
  decided_days?: string | null;
  version?: number;
  reason?: string;
  rejection_reason?: string | null;
  handover_notes?: string | null;
  designated_decider_user_id?: string | null;
}

/** LeavePageMetaDto: keyset page metadata; `limit` is at most 100. */
export interface LeavePageMeta {
  total: number;
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

/** LeaveRequestPageResponseDto: the list endpoints return a page, not an array. */
export interface LeaveRequestPage {
  data: LeaveRequest[];
  meta: LeavePageMeta;
}

/** LeaveBalanceResponseDto: exact decimal-string days summed from the ledger. */
export interface LeaveBalance {
  staff_id: string;
  leave_type: string;
  total_days: string;
  used_days: string;
  remaining_days: string;
  policy_confirmed: boolean;
}

export interface CreateLeaveRequestInput {
  staff_id: string;
  /** Any code the employer's published policy defines; LeaveTypeCode lists only the usual ones. */
  leave_type: string;
  start_date: string;
  end_date: string;
  // Wire field MUST be `total_days` — the backend CreateLeaveRequestDto
  // whitelists `total_days` (@IsInt @Min(1) @Max(366)) and the global
  // ValidationPipe (whitelist + forbidNonWhitelisted) 400s on the read-only
  // `days_requested` key while also rejecting the body for the missing
  // required `total_days`. `createLeaveRequest` posts this verbatim, so the
  // input itself has to carry `total_days`.
  total_days: number;
  reason: string;
  /** Held by the submitting UI so a re-submit replays instead of duplicating. */
  intent_id?: string;
}

// ============================================
// API Functions
// ============================================

// R31-04: repointed off the non-existent /university/leave-* routes onto the
// real backend LeaveController (@Controller('staff/leave')). The action
// endpoints are POST on the backend (not PATCH), approve takes no body (the
// approver is derived from the JWT), and the by-staff list is a path param.
/** One keyset page of the register; `after` is the previous page's `meta.nextCursor`. */
export async function fetchLeaveRequestsPage(status?: LeaveRequest['status'], after?: string): Promise<LeaveRequestPage> {
  const { data, meta } = unwrapPage(
    await backendApi.get<LeaveRequest[] | LeaveRequestPage>('/staff/leave/requests', {
      params: { status, limit: PAGE_LIMIT, after },
    })
  );
  if (!Array.isArray(data) || !meta) throw new Error('Leave request register returned no page');
  return { data, meta: { total: meta.total ?? data.length, limit: meta.limit ?? PAGE_LIMIT, hasMore: meta.hasMore === true, nextCursor: meta.nextCursor ?? null } };
}

/** Every request, walking the keyset pages (bounded by the materialization limit). */
export async function fetchLeaveRequests(status?: LeaveRequest['status']): Promise<LeaveRequest[]> {
  return fetchAllRows<LeaveRequest>(
    (after) => backendApi.get('/staff/leave/requests', { params: { status, limit: PAGE_LIMIT, after } }),
    { resource: 'Leave request register' }
  );
}

export async function fetchLeaveRequestsByStaff(staffId: string): Promise<LeaveRequest[]> {
  return fetchAllRows<LeaveRequest>(
    (after) => backendApi.get(`/staff/leave/requests/staff/${staffId}`, { params: { limit: PAGE_LIMIT, after } }),
    { resource: 'Staff leave request history' }
  );
}

export async function fetchLeaveBalance(staffId: string): Promise<LeaveBalance[]> {
  const { data } = await backendApi.get<LeaveBalance[]>(`/staff/leave/balance/${staffId}`);
  return data;
}

export async function createLeaveRequest(input: CreateLeaveRequestInput): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>('/staff/leave/requests', input);
  return data;
}

function requireVersion(version: number | undefined): number {
  // A decision without the reviewed version would approve blind.
  if (!Number.isInteger(version) || (version as number) < 1) {
    throw new Error('This leave request has no version; reload and try again');
  }
  return version as number;
}

export async function approveLeaveRequest(id: string, _approvedBy: string | undefined, intentId: string | undefined, expectedVersion: number | undefined): Promise<LeaveRequest> {
  // Backend derives the approver from the JWT; the body carries the reviewed version.
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/decisions`, {
    decision: 'APPROVED',
    expected_version: requireVersion(expectedVersion),
    ...intentBody(intentId),
  });
  return data;
}

export async function rejectLeaveRequest(id: string, reason: string, intentId: string | undefined, expectedVersion: number | undefined): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/decisions`, {
    decision: 'REJECTED',
    expected_version: requireVersion(expectedVersion),
    reason,
    ...intentBody(intentId),
  });
  return data;
}

export async function cancelLeaveRequest(id: string, intentId?: string): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/cancel`, intentBody(intentId));
  return data;
}
