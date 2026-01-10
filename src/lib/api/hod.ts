/**
 * HOD (Head of Department) API Service
 *
 * Handles department management, delegations, grades verification, and announcements.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES - DEPARTMENT
// ============================================================================

export interface Department {
  id: string;
  tenant_id: string;
  name: string;
  code?: string | null;
  description?: string | null;
  head_of_department_id?: string | null;
  is_active?: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// TYPES - STAFF
// ============================================================================

export interface DepartmentStaff {
  id: string;
  user_id: string;
  employee_type?: string;
  designation?: string;
  employment_status?: string;
  profiles?: { full_name?: string; email?: string };
}

// ============================================================================
// TYPES - SUBJECTS (Courses)
// ============================================================================

export interface DepartmentCourse {
  id: string;
  name: string;
  code?: string;
  category?: string;
  is_active?: boolean;
}

// ============================================================================
// TYPES - DELEGATIONS
// ============================================================================

export interface DepartmentDelegation {
  id: string;
  department_id: string;
  delegate_id: string;
  delegator_id: string;
  delegation_type: string;
  permissions: string[];
  start_date: string;
  end_date?: string | null;
  reason?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  delegator?: { profiles?: { full_name?: string; email?: string } };
  delegate?: { profiles?: { full_name?: string; email?: string } };
}

export interface DelegationWithProfile extends DepartmentDelegation {
  profiles: { full_name: string; email: string };
}

// ============================================================================
// TYPES - GRADES
// ============================================================================

export interface PendingGrade {
  id: string;
  marks_obtained: number;
  letter_grade?: string;
  remarks?: string | null;
  verified_at?: string | null;
  students: {
    admission_number: string;
    profiles?: { full_name: string };
  };
  subjects: { name: string; code?: string };
}

// ============================================================================
// TYPES - ANNOUNCEMENTS
// ============================================================================

export interface HODAnnouncement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  is_published: boolean;
  publish_at: string | null;
  created_at: string;
}

// ============================================================================
// TYPES - STATS
// ============================================================================

export interface HodStats {
  departmentName: string;
  staffCount: number;
  activeDelegations: number;
  pendingGrades: number;
}

// ============================================================================
// DEPARTMENT
// ============================================================================

/**
 * Fetch HOD's department.
 */
export async function fetchHodDepartment(): Promise<Department | null> {
  const { data } = await backendApi.get<Department | null>('/hod/department');
  return data;
}

/**
 * Fetch HOD's department ID (compatibility alias).
 */
export async function fetchHodDepartmentId(): Promise<string | null> {
  const dept = await fetchHodDepartment();
  return dept?.id ?? null;
}

/**
 * Fetch department by ID.
 */
export async function fetchDepartmentById(
  departmentId: string
): Promise<Department> {
  const { data } = await backendApi.get<Department>(
    `/hod/department/${departmentId}`
  );
  return data;
}

/**
 * Alias for compatibility.
 */
export async function fetchHODDepartment(): Promise<Department | null> {
  return fetchHodDepartment();
}

// ============================================================================
// STATS
// ============================================================================

/**
 * Fetch HOD stats for department.
 */
export async function fetchHodStats(departmentId: string): Promise<HodStats> {
  const { data } = await backendApi.get<HodStats>(
    `/hod/department/${departmentId}/stats`
  );
  return data;
}

// ============================================================================
// STAFF
// ============================================================================

/**
 * Fetch department staff.
 */
export async function fetchDepartmentStaff(
  departmentId: string
): Promise<DepartmentStaff[]> {
  const { data } = await backendApi.get<DepartmentStaff[]>(
    `/hod/department/${departmentId}/staff`
  );
  return data;
}

/**
 * Fetch department staff count.
 */
export async function fetchDepartmentStaffCount(
  departmentId: string
): Promise<number> {
  const { data } = await backendApi.get<number>(
    `/hod/department/${departmentId}/staff/count`
  );
  return data;
}

// ============================================================================
// SUBJECTS
// ============================================================================

/**
 * Fetch department courses (subjects).
 */
export async function fetchDepartmentCourses(
  departmentId: string
): Promise<DepartmentCourse[]> {
  const { data } = await backendApi.get<DepartmentCourse[]>(
    `/hod/department/${departmentId}/subjects`
  );
  return data;
}

// ============================================================================
// DELEGATIONS
// ============================================================================

/**
 * Fetch department delegations.
 */
export async function fetchDepartmentDelegations(
  departmentId: string
): Promise<DepartmentDelegation[]> {
  const { data } = await backendApi.get<DepartmentDelegation[]>(
    `/hod/department/${departmentId}/delegations`
  );
  return data;
}

/**
 * Fetch active delegations with profile info.
 */
export async function fetchDelegationsWithProfiles(
  departmentId: string
): Promise<DelegationWithProfile[]> {
  const { data } = await backendApi.get<DelegationWithProfile[]>(
    `/hod/department/${departmentId}/delegations/active`
  );
  return data;
}

/**
 * Create delegation.
 */
export async function createDelegation(delegation: {
  departmentId: string;
  delegateId: string;
  delegationType: string;
  permissions: string[];
  startDate: string;
  endDate?: string | null;
  reason?: string | null;
}): Promise<DepartmentDelegation> {
  const { data } = await backendApi.post<DepartmentDelegation>(
    `/hod/department/${delegation.departmentId}/delegations`,
    {
      delegate_id: delegation.delegateId,
      delegation_type: delegation.delegationType,
      permissions: delegation.permissions,
      start_date: delegation.startDate,
      end_date: delegation.endDate,
      reason: delegation.reason,
    }
  );
  return data;
}

/**
 * Revoke delegation.
 */
export async function revokeDelegation(delegationId: string): Promise<void> {
  await backendApi.patch(`/hod/delegations/${delegationId}/revoke`);
}

/**
 * Revoke delegation by ID (alias).
 */
export async function revokeDelegationById(delegationId: string): Promise<void> {
  return revokeDelegation(delegationId);
}

// ============================================================================
// GRADES
// ============================================================================

/**
 * Fetch pending grades for department.
 */
export async function fetchDepartmentGrades(
  departmentId: string
): Promise<PendingGrade[]> {
  const { data } = await backendApi.get<PendingGrade[]>(
    `/hod/department/${departmentId}/grades/pending`
  );
  return data;
}

/**
 * Fetch department pending grades (alias).
 */
export async function fetchDepartmentPendingGrades(
  departmentId: string
): Promise<PendingGrade[]> {
  return fetchDepartmentGrades(departmentId);
}

/**
 * Verify grades.
 */
export async function verifyGrades(gradeIds: string[]): Promise<number> {
  const { data } = await backendApi.post<{ count: number }>(
    '/hod/grades/verify',
    { gradeIds }
  );
  return data.count;
}

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================

/**
 * Fetch HOD announcements.
 */
export async function fetchHODAnnouncements(): Promise<HODAnnouncement[]> {
  const { data } = await backendApi.get<HODAnnouncement[]>('/hod/announcements');
  return data;
}

/**
 * Create HOD announcement.
 */
export async function createHODAnnouncement(announcement: {
  title: string;
  content: string;
  targetAudience: string;
}): Promise<HODAnnouncement> {
  const { data } = await backendApi.post<HODAnnouncement>('/hod/announcements', {
    title: announcement.title,
    content: announcement.content,
    target_audience: announcement.targetAudience,
  });
  return data;
}
