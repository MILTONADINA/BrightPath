/**
 * Settings API — Activities, Plan Instances, Teachers, Org Admin, Course Unit Import
 */

import { backendApi } from '../backendApi';
import { unwrapPage } from '../pagination';
import type { ActivityLog, PlanInstance } from './core';

// ============================================================================
// ACTIVITIES
// ============================================================================

export async function fetchActivities(params: {
  entityType?: string;
  action?: string;
  dateFrom?: string;
  dateTo?: string;
  limit?: number;
}): Promise<ActivityLog[]> {
  const response = await backendApi.get<
    ActivityLog[] | { data: ActivityLog[]; meta?: { hasMore?: boolean } }
  >('/settings/audit-logs', {
    params,
  });
  return unwrapPage({ data: response.data }).data;
}

// ============================================================================
// PLAN INSTANCES
// ============================================================================

export async function fetchActivePlanInstance(): Promise<PlanInstance | null> {
  // INV-TRUTH-001: only a successful null means "no active plan"; an outage
  // must reject so consumers cannot label a paid tenant as Free Plan.
  const { data } = await backendApi.get<PlanInstance | null>('/billing/tenant-plans/active');
  return data;
}

// ============================================================================
// TEACHER LIST
// ============================================================================

export async function fetchTeachersList(): Promise<Array<{ id: string; full_name: string }>> {
  const { data } = await backendApi.get<Array<{ id: string; full_name: string }>>('/staff/teachers');
  return data || [];
}

// ============================================================================
// ORG ADMIN
// ============================================================================

export interface OrgSchoolWithCounts {
  id: string;
  name: string;
  status: string;
  student_count: number;
  staff_count: number;
}

export async function fetchOrgSchoolsWithCounts(): Promise<OrgSchoolWithCounts[]> {
  // Backend exposes schools-with-counts via the owner dashboard endpoint, which
  // returns { id, name, status, student_count, staff_count } per school.
  const { data } = await backendApi.get('/owner/dashboard/schools');
  if (Array.isArray(data)) return data as OrgSchoolWithCounts[];
  const inner = (data as { data?: OrgSchoolWithCounts[] })?.data;
  return Array.isArray(inner) ? inner : [];
}

// ============================================================================
// COURSE UNIT IMPORT
// ============================================================================

export async function importCourseUnits(units: Array<{
  course_code: string;
  unit_code: string;
  unit_name: string;
  credits?: number;
  description?: string;
  order_number?: number;
}>): Promise<{
  successful: number;
  failed: number;
  errors: Array<{ row: number; field: string; message: string; value?: string }>;
}> {
  const { data } = await backendApi.post('/imports/course-units', { units });
  return data;
}
