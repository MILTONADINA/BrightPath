/**
 * HOD API - Staff Members, Course Details, Analytics & Delegation Lookup
 */

import { API_OPERATIONS } from '@brightpath/shared/api';
import { backendApi } from '../backendApi';
import type { Department } from './department';

/** Generated operation path, relative to the client's /api/v1 base. */
const operationPath = (operation: { path: string }, departmentId = '') =>
  operation.path.replace(/^\/api\/v1/, '').replace('{id}', encodeURIComponent(departmentId));

// ============================================================================
// DEPARTMENT STAFF MEMBERS (with full profile details)
// ============================================================================

export interface DepartmentStaffMember {
  is_primary: boolean;
  staff: {
    id: string;
    employee_number?: string;
    hire_date?: string;
    profile: {
      id: string;
      full_name: string;
      email?: string;
      phone?: string;
      avatar_url?: string;
    };
  };
}

export async function fetchDepartmentStaffMembers(
  departmentId: string
): Promise<DepartmentStaffMember[]> {
  const { data } = await backendApi.get<DepartmentStaffMember[]>(
    `/hod/department/${departmentId}/staff/members`
  );
  return data;
}

// ============================================================================
// DEPARTMENT COURSES WITH STAFF ASSIGNMENTS
// ============================================================================

export interface DepartmentCourseDetailed {
  id: string;
  code: string;
  name: string;
  description?: string;
  credits?: number;
  level?: string;
  status?: string;
}

export interface DepartmentStaffAssignment {
  id: string;
  name: string;
  email: string;
  courses: string[];
}

export async function fetchDepartmentCoursesDetailed(
  departmentId: string
): Promise<DepartmentCourseDetailed[]> {
  const { data } = await backendApi.get<DepartmentCourseDetailed[]>(
    `/hod/department/${departmentId}/courses`
  );
  return data;
}

export async function fetchDepartmentStaffAssignments(
  departmentId: string
): Promise<DepartmentStaffAssignment[]> {
  const { data } = await backendApi.get<DepartmentStaffAssignment[]>(
    `/hod/department/${departmentId}/staff/assignments`
  );
  return data;
}

// ============================================================================
// DEPARTMENT ANALYTICS
// ============================================================================

export interface DepartmentMeanScore {
  subject_code: string;
  mean_value: number;
  term_name?: string;
}

export interface DepartmentCoverageItem {
  subject_code: string;
  planned_assessments: number;
  completed_assessments: number;
  coverage_percentage: number;
  term_name?: string;
}

export interface DepartmentAnalyticsCourse {
  id: string;
  name: string;
  code: string;
}

export async function fetchDepartmentForHOD(): Promise<Department | null> {
  const { data } = await backendApi.get<Department | null>(
    operationPath(API_OPERATIONS.HodController_findMyDepartment)
  );
  return data;
}

export async function fetchDepartmentMeanScores(
  _departmentId: string
): Promise<DepartmentMeanScore[]> {
  // A deferred producer is not a measured empty cohort or a zero mean.
  throw new Error('Department mean scores are not available.');
}

export async function fetchDepartmentAssessmentCoverage(
  departmentId: string
): Promise<DepartmentCoverageItem[]> {
  const { data } = await backendApi.get<DepartmentCoverageItem[]>(
    operationPath(API_OPERATIONS.HodAnalyticsController_coverage, departmentId)
  );
  return data;
}

export async function fetchDepartmentCoursesList(
  departmentId: string
): Promise<DepartmentAnalyticsCourse[]> {
  const { data } = await backendApi.get<DepartmentAnalyticsCourse[]>(
    operationPath(API_OPERATIONS.HodAnalyticsController_coursesList, departmentId)
  );
  return data;
}

// ============================================================================
// DELEGATION STAFF LOOKUP
// ============================================================================

export interface DelegationStaffOption {
  user_id: string;
  profiles: { full_name: string; email: string };
}

/** Mirrors CreateDelegationDto/OpenAPI; only permissions with a live guard. */
export const HOD_DELEGATION_PERMISSIONS = ['verify_grades'] as const;
export type HodDelegationPermission = (typeof HOD_DELEGATION_PERMISSIONS)[number];

export async function fetchDepartmentStaffForDelegation(
  departmentId: string
): Promise<DelegationStaffOption[]> {
  const { data } = await backendApi.get<DelegationStaffOption[]>(
    `/hod/department/${departmentId}/staff/delegation-options`
  );
  return data;
}

export async function createDelegationSimple(input: {
  departmentId: string;
  delegateId: string;
  permission: HodDelegationPermission;
  expiresAt?: string | null;
  notes?: string | null;
}): Promise<void> {
  await backendApi.post(
    `/hod/department/${input.departmentId}/delegations`,
    {
      delegate_id: input.delegateId,
      permission_scope: { permission: input.permission },
      end_date: input.expiresAt ?? undefined,
      reason: input.notes ?? undefined,
    }
  );
}
