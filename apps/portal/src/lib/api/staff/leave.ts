import { backendApi } from '../backendApi';
import { calendarDayDistance } from '@/lib/date/tenant-day';
import type { Staff } from './crud';
import { intentBody } from '../leave-intent';

export interface LeaveRequest {
  id: string;
  staff_id: string;
  leave_type:
    | 'annual'
    | 'sick'
    | 'maternity'
    | 'paternity'
    | 'bereavement'
    | 'study'
    | 'unpaid'
    | 'other';
  start_date: string;
  end_date: string;
  /** Numeric form of `requested_days`; null when the API row carries none. */
  days_count: number | null;
  /** Exact decimal string from LeaveRequestResponseDto. */
  requested_days?: string;
  /** Requester and designated decider only. */
  reason?: string;
  reason_category?: string | null;
  status: 'pending' | 'approved' | 'partially_approved' | 'rejected' | 'cancelled';
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  /** Row version the decider reviewed; sent back as expected_version. */
  version?: number;
  created_at: string;
  staff?: Pick<Staff, 'id' | 'staff_number' | 'profiles'>;
}

export async function createLeaveRequest(input: {
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
  intent_id?: string;
}): Promise<LeaveRequest> {
  const total_days = Math.abs(calendarDayDistance(input.start_date, input.end_date)) + 1;
  const { data } = await backendApi.post<LeaveRequest>('/staff/leave/requests', {
    leave_type: input.leave_type,
    start_date: input.start_date,
    end_date: input.end_date,
    total_days,
    reason: input.reason,
    ...intentBody(input.intent_id),
  });
  return data;
}

function requireVersion(version: number | undefined): number {
  // A decision without the reviewed version would approve blind (no 409 on a
  // changed request), so refuse to send one.
  if (!Number.isInteger(version) || (version as number) < 1) {
    throw new Error('This leave request has no version; reload and try again');
  }
  return version as number;
}

export async function approveLeaveRequest(
  requestId: string,
  _approvedBy: string | undefined,
  intentId: string | undefined,
  expectedVersion: number | undefined,
): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(
    `/staff/leave/requests/${requestId}/decisions`,
    {
      decision: 'APPROVED',
      expected_version: requireVersion(expectedVersion),
      ...intentBody(intentId),
    },
  );
  return data;
}

export async function rejectLeaveRequest(
  requestId: string,
  _approvedBy: string,
  reason: string,
  intentId: string | undefined,
  expectedVersion: number | undefined,
): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(
    `/staff/leave/requests/${requestId}/decisions`,
    {
      decision: 'REJECTED',
      expected_version: requireVersion(expectedVersion),
      reason,
      ...intentBody(intentId),
    },
  );
  return data;
}

// The API row carries `requested_days`, a decimal string. A missing or
// unparseable value stays null rather than rendering as a silent zero.
function mapLeaveDays(request: LeaveRequest): LeaveRequest {
  const days =
    request.requested_days === undefined ? Number.NaN : Number(request.requested_days);
  return { ...request, days_count: Number.isFinite(days) ? days : null };
}

export async function fetchLeaveRequests(params: {
  staffId?: string;
  status?: LeaveRequest['status'];
  year?: number;
}): Promise<LeaveRequest[]> {
  const { fetchAllRows } = await import('../pagination');
  const status = params.status && (params.status as string) !== 'all' ? params.status : undefined;
  if (params.staffId) {
    const data = await fetchAllRows<LeaveRequest>(
      (after) =>
        backendApi.get(`/staff/leave/requests/staff/${params.staffId}`, {
          params: { limit: 100, after },
        }),
      { resource: 'Staff leave request history' },
    );
    const rows = data.map(mapLeaveDays);
    return status ? rows.filter((request) => request.status === status) : rows;
  }
  const data = await fetchAllRows<LeaveRequest>(
    (after) =>
      backendApi.get('/staff/leave/requests', {
        params: { status, limit: 100, after },
      }),
    { resource: 'Leave request register' },
  );
  return data.map(mapLeaveDays);
}

/** One ledger-derived balance per leave type; days are exact decimal strings. */
export interface LeaveBalanceRow {
  staff_id: string;
  leave_type: string;
  total_days: string;
  used_days: string;
  remaining_days: string;
  policy_confirmed: boolean;
}

export async function getStaffLeaveBalance(staffId: string, _year?: number) {
  const { data } = await backendApi.get<LeaveBalanceRow[]>(`/staff/leave/balance/${staffId}`);
  return data;
}
