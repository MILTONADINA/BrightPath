/**
 * Principal API Service
 *
 * Handles principal dashboard and school management operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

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
  total: number;
}

// ============================================================================
// PRINCIPAL DASHBOARD
// ============================================================================

export async function fetchPendingApprovals(
  _schoolId?: string
): Promise<PendingApprovals> {
  const { data } = await backendApi.get<PendingApprovals>('/principal/pending-approvals');
  return data;
}

export async function fetchRecentCommunications(
  _tenantId?: string
): Promise<RecentCommunication[]> {
  const { data } = await backendApi.get<RecentCommunication[]>(
    '/principal/recent-communications'
  );
  return data;
}

export async function fetchUpcomingEvents(_schoolId?: string): Promise<UpcomingEvent[]> {
  const { data } = await backendApi.get<UpcomingEvent[]>('/principal/upcoming-events');
  return data;
}

export async function fetchSystemAlerts(_tenantId?: string): Promise<SystemAlert[]> {
  const { data } = await backendApi.get<SystemAlert[]>('/principal/system-alerts');
  return data;
}

export async function fetchOverdueFees(_tenantId?: string): Promise<OverdueFees> {
  const { data } = await backendApi.get<OverdueFees>('/principal/overdue-fees');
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

export async function fetchGradeStats(
  _tenantId: string,
  termId: string
): Promise<GradeStatData[]> {
  const { data } = await backendApi.get<GradeStatData[]>(
    `/principal/grade-release/terms/${termId}/grade-stats`
  );
  return data;
}

export async function fetchTotalActiveStudents(_tenantId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(
    '/principal/students/active-count'
  );
  return data.count;
}

export async function publishAssessments(
  _tenantId: string,
  assessmentIds: string[]
): Promise<void> {
  await backendApi.post('/principal/grade-release/publish', { assessmentIds });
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
  reason: string;
  status: string;
  created_at: string;
  staff?: { profiles?: { full_name: string } | null } | null;
}

export async function fetchPendingAssessmentsForApproval(
  _tenantId?: string
): Promise<PendingAssessment[]> {
  const { data } = await backendApi.get<PendingAssessment[]>(
    '/principal/approvals/assessments'
  );
  return data;
}

export async function fetchPendingLeaveRequests(
  _tenantId?: string
): Promise<PendingLeaveRequest[]> {
  const { data } = await backendApi.get<PendingLeaveRequest[]>(
    '/principal/approvals/leave-requests'
  );
  return data;
}

export async function approveAssessment(
  assessmentId: string,
  _tenantId?: string
): Promise<void> {
  await backendApi.post(`/principal/approvals/assessments/${assessmentId}/approve`);
}

export async function approveLeaveRequest(
  requestId: string,
  _tenantId?: string,
  _approvedById?: string
): Promise<void> {
  await backendApi.post(`/principal/approvals/leave-requests/${requestId}/approve`);
}

export async function denyLeaveRequest(
  requestId: string,
  _tenantId?: string,
  _approvedById?: string
): Promise<void> {
  await backendApi.post(`/principal/approvals/leave-requests/${requestId}/deny`);
}
