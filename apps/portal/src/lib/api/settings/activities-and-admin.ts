/**
 * Settings API — Activities, Plan Instances, Teachers, Org Admin, Course Unit Import
 */

import { backendApi } from '../backendApi';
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
  const { data } = await backendApi.get<ActivityLog[]>('/settings/activities', {
    params,
  });
  return data;
}

// ============================================================================
// PLAN INSTANCES
// ============================================================================

export async function fetchActivePlanInstance(): Promise<PlanInstance | null> {
  try {
    const { data } = await backendApi.get<PlanInstance | null>('/billing/tenant-plans/active');
    return data;
  } catch {
    return null;
  }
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
  const { data } = await backendApi.get<OrgSchoolWithCounts[]>('/organization/schools-with-counts');
  return data || [];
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
