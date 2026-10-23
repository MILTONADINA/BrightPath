/**
 * Principal API Service
 *
 * Handles principal dashboard and school management operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { fetchAllRows } from './pagination';
import { intentBody } from './leave-intent';

// ============================================================================
// TYPES
// ============================================================================

export interface PendingApprovals {
  assessments: number;
  expenses: number;
  leaveRequests: number;
}

export interface RecentCommunication {
  id: string;
  subject: string | null;
  channel: string;
  status: string;
  created_at: string;
  metadata: Record<string, unknown> | null;
}

export interface UpcomingEvent {
  id: string;
  title: string;
  start_date: string;
  end_date: string | null;
  event_type: string | null;
}

export interface SystemAlert {
  type: string;
  message: string;
  action?: string;
}

export interface OverdueFees {
  count: number;
  total: string;
  currency: string | null;
}

// ============================================================================
// PRINCIPAL DASHBOARD
// ============================================================================

export async function fetchPendingApprovals(_schoolId?: string): Promise<PendingApprovals> {
  const { data } = await backendApi.get<PendingApprovals>('/principal/approvals/counts');
  return data;
}

export async function fetchRecentCommunications(
  _tenantId?: string
): Promise<RecentCommunication[]> {
  const { data } = await backendApi.get<RecentCommunication[]>('/principal/recent-communications');
  return data;
}

export async function fetchUpcomingEvents(_schoolId?: string): Promise<UpcomingEvent[]> {
  const { data } = await backendApi.get<UpcomingEvent[]>('/calendar/events/upcoming');
  return data;
}

export async function fetchSystemAlerts(_tenantId?: string): Promise<SystemAlert[]> {
  const { data } = await backendApi.get<SystemAlert[]>('/principal/system-alerts');
  return data;
}

export async function fetchOverdueFees(_tenantId?: string): Promise<OverdueFees> {
  const { data } = await backendApi.get<OverdueFees>('/finance/overdue-fees');
  return data;
}

// ============================================================================
// GRADE RELEASE PAGE
// ============================================================================

export interface TermForRelease {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
}

export interface AssessmentForRelease {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  terms?: { id: string; name: string } | null;
}

export interface GradeStatData {
  assessment_id: string;
  entered_count: number;
}

export async function fetchCurrentTermForRelease(
  _tenantId?: string
): Promise<TermForRelease | null> {
  const { data } = await backendApi.get<TermForRelease | null>(
    '/principal/grade-release/current-term'
  );
  return data;
}

export async function fetchTermAssessments(
  _tenantId: string,
  termId: string
): Promise<AssessmentForRelease[]> {
  const { data } = await backendApi.get<AssessmentForRelease[]>(
    `/principal/grade-release/terms/${termId}/assessments`
  );
  return data;
}

export async function fetchGradeStats(_tenantId: string, termId: string): Promise<GradeStatData[]> {
  const { data } = await backendApi.get<GradeStatData[]>(
    `/principal/grade-release/terms/${termId}/grade-stats`
  );
  return data;
}

export async function fetchTotalActiveStudents(_tenantId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/principal/students/active-count');
  return data.count;
}

export async function publishAssessments(
  _tenantId: string,
  assessmentIds: string[]
): Promise<void> {
  await backendApi.patch('/grades/assessments/publish', { assessmentIds });
}

// ============================================================================
// APPROVALS PAGE
// ============================================================================

export interface PendingAssessment {
  id: string;
  name: string;
  type: string;
  max_marks: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  terms?: { name: string } | null;
}

export interface PendingLeaveRequest {
  id: string;
  start_date: string;
  end_date: string;
  leave_type: string;
  reason_category: string | null;
  status: string;
  created_at: string;
  staff?: { profiles?: { full_name: string } | null } | null;
}

export async function fetchPendingAssessmentsForApproval(
  _tenantId?: string
): Promise<PendingAssessment[]> {
  // The endpoint returns {data, meta} keyset pages of at most 100 rows.
  return fetchAllRows<PendingAssessment>(
    (after) => backendApi.get('/principal/approvals/assessments', { params: { limit: 100, after } }),
    { resource: 'Assessments awaiting approval' }
  );
}

export async function fetchPendingLeaveRequests(
  _tenantId?: string
): Promise<PendingLeaveRequest[]> {
  return fetchAllRows<PendingLeaveRequest>(
    (after) => backendApi.get('/principal/approvals/leave-requests', { params: { limit: 100, after } }),
    { resource: 'Leave requests awaiting approval' }
  );
}

export async function approveAssessment(assessmentId: string, _tenantId?: string): Promise<void> {
  await backendApi.post(`/grades/assessments/${assessmentId}/verify-hod`, {
    approved: true,
  });
}

export async function approveLeaveRequest(
  requestId: string,
  _tenantId: string | undefined,
  _approvedById: string | undefined,
  intentId: string | undefined,
  expectedVersion: number
): Promise<void> {
  // /decisions carries the reviewed version; the deprecated /approve did not.
  await backendApi.post(`/staff/leave/requests/${requestId}/decisions`, {
    decision: 'APPROVED',
    expected_version: expectedVersion,
    ...intentBody(intentId),
  });
}

export async function denyLeaveRequest(
  requestId: string,
  _tenantId: string | undefined,
  _approvedById: string | undefined,
  reason: string,
  intentId: string | undefined,
  expectedVersion: number
): Promise<void> {
  const normalizedReason = reason.trim();
  if (!normalizedReason) throw new Error('A denial reason is required');
  await backendApi.post(`/staff/leave/requests/${requestId}/decisions`, {
    decision: 'REJECTED',
    expected_version: expectedVersion,
    reason: normalizedReason,
    ...intentBody(intentId),
  });
}
