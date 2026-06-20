/**
 * Leave Management API Service
 *
 * Handles staff leave requests and balances.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface LeaveRequest {
  id: string;
  tenant_id: string;
  staff_id: string;
  leave_type: 'annual' | 'sick' | 'maternity' | 'paternity' | 'bereavement' | 'study' | 'unpaid' | 'other';
  start_date: string;
  end_date: string;
  days_requested: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  attachment_url?: string;
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  staff?: { id: string; first_name: string; last_name: string };
}

export interface LeaveBalance {
  id: string;
  tenant_id: string;
  staff_id: string;
  leave_type: LeaveRequest['leave_type'];
  academic_year_id?: string;
  total_days: number;
  used_days: number;
  remaining_days: number;
  created_at: string;
  updated_at: string;
}

export interface CreateLeaveRequestInput {
  staff_id: string;
  leave_type: LeaveRequest['leave_type'];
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
  attachment_url?: string;
}

// ============================================
// API Functions
// ============================================

// R31-04: repointed off the non-existent /university/leave-* routes onto the
// real backend LeaveController (@Controller('staff/leave')). The action
// endpoints are POST on the backend (not PATCH), approve takes no body (the
// approver is derived from the JWT), and the by-staff list is a path param.
export async function fetchLeaveRequests(status?: LeaveRequest['status']): Promise<LeaveRequest[]> {
  const { data } = await backendApi.get<LeaveRequest[]>('/staff/leave/requests', {
    params: status ? { status } : undefined,
  });
  return data;
}

export async function fetchLeaveRequestsByStaff(staffId: string): Promise<LeaveRequest[]> {
  const { data } = await backendApi.get<LeaveRequest[]>(`/staff/leave/requests/staff/${staffId}`);
  return data;
}

export async function fetchLeaveBalance(staffId: string): Promise<LeaveBalance[]> {
  const { data } = await backendApi.get<LeaveBalance[]>(`/staff/leave/balance/${staffId}`);
  return data;
}

export async function createLeaveRequest(input: CreateLeaveRequestInput): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>('/staff/leave/requests', input);
  return data;
}

export async function approveLeaveRequest(id: string, _approvedBy?: string): Promise<LeaveRequest> {
  // Backend derives the approver from the JWT; no body is sent.
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/approve`, {});
  return data;
}

export async function rejectLeaveRequest(id: string, reason: string): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/reject`, {
    reason,
  });
  return data;
}

export async function cancelLeaveRequest(id: string): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${id}/cancel`, {});
  return data;
}
