/**
 * HOD API - Department, Staff, Subjects, Delegations & Grades
 */

import { backendApi } from '../backendApi';

// ============================================================================
// TYPES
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

export interface DepartmentStaff {
  id: string;
  user_id: string;
  employee_type?: string;
  designation?: string;
  employment_status?: string;
  profiles?: { full_name?: string; email?: string };
}

export interface DepartmentCourse {
  id: string;
  name: string;
  code?: string;
  category?: string;
  is_active?: boolean;
}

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

export interface PendingGrade {
  id: string;
  marks_obtained: number;
  letter_grade?: string;
  remarks?: string | null;
  verified_at?: string | null;
  students: { admission_number: string; profiles?: { full_name: string } };
  subjects: { name: string; code?: string };
}

export interface HODAnnouncement {
  id: string;
  title: string;
  content: string;
  target_audience: string;
  is_published: boolean;
  publish_at: string | null;
  created_at: string;
}

export interface HodStats {
  departmentName: string;
  staffCount: number;
  activeDelegations: number;
  pendingGrades: number;
}

// ============================================================================
// DEPARTMENT
// ============================================================================

export async function fetchHodDepartment(): Promise<Department | null> {
  const { data } = await backendApi.get<Department | null>('/hod/department');
  return data;
}

export async function fetchHodDepartmentId(): Promise<string | null> {
  const dept = await fetchHodDepartment();
  return dept?.id ?? null;
}

export async function fetchDepartmentById(departmentId: string): Promise<Department> {
  const { data } = await backendApi.get<Department>(`/hod/department/${departmentId}`);
  return data;
}

export async function fetchHODDepartment(): Promise<Department | null> {
  return fetchHodDepartment();
}

// ============================================================================
// STATS
// ============================================================================

export async function fetchHodStats(departmentId: string): Promise<HodStats> {
  const { data } = await backendApi.get<HodStats>(`/hod/department/${departmentId}/stats`);
  return data;
}

// ============================================================================
// STAFF
// ============================================================================

export async function fetchDepartmentStaff(departmentId: string): Promise<DepartmentStaff[]> {
  const { data } = await backendApi.get<DepartmentStaff[]>(`/hod/department/${departmentId}/staff`);
  return data;
}

export async function fetchDepartmentStaffCount(departmentId: string): Promise<number> {
  const { data } = await backendApi.get<number>(`/hod/department/${departmentId}/staff/count`);
  return data;
}

// ============================================================================
// SUBJECTS
// ============================================================================

export async function fetchDepartmentCourses(departmentId: string): Promise<DepartmentCourse[]> {
  const { data } = await backendApi.get<DepartmentCourse[]>(`/hod/department/${departmentId}/subjects`);
  return data;
}

// ============================================================================
// DELEGATIONS
// ============================================================================

export async function fetchDepartmentDelegations(departmentId: string): Promise<DepartmentDelegation[]> {
  const { data } = await backendApi.get<DepartmentDelegation[]>(`/hod/department/${departmentId}/delegations`);
  return data;
}

export async function fetchDelegationsWithProfiles(departmentId: string): Promise<DelegationWithProfile[]> {
  const { data } = await backendApi.get<DelegationWithProfile[]>(`/hod/department/${departmentId}/delegations/active`);
  return data;
}

export async function createDelegation(delegation: {
  departmentId: string; delegateId: string; delegationType: string; permissions: string[];
  startDate: string; endDate?: string | null; reason?: string | null;
}): Promise<DepartmentDelegation> {
  const { data } = await backendApi.post<DepartmentDelegation>(
    `/hod/department/${delegation.departmentId}/delegations`,
    { delegate_id: delegation.delegateId, delegation_type: delegation.delegationType, permissions: delegation.permissions, start_date: delegation.startDate, end_date: delegation.endDate, reason: delegation.reason }
  );
  return data;
}

export async function revokeDelegation(delegationId: string): Promise<void> {
  await backendApi.patch(`/hod/delegations/${delegationId}/revoke`);
}

export async function revokeDelegationById(delegationId: string): Promise<void> {
  return revokeDelegation(delegationId);
}

// ============================================================================
// GRADES
// ============================================================================

export async function fetchDepartmentGrades(departmentId: string): Promise<PendingGrade[]> {
  const { data } = await backendApi.get<PendingGrade[]>(`/hod/department/${departmentId}/grades/pending`);
  return data;
}

export async function fetchDepartmentPendingGrades(departmentId: string): Promise<PendingGrade[]> {
  return fetchDepartmentGrades(departmentId);
}

export async function verifyGrades(gradeIds: string[]): Promise<number> {
  const { data } = await backendApi.post<{ count: number }>('/hod/grades/verify', { gradeIds });
  return data.count;
}

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================

export async function fetchHODAnnouncements(): Promise<HODAnnouncement[]> {
  const { data } = await backendApi.get<HODAnnouncement[]>('/hod/announcements');
  return data;
}

export async function createHODAnnouncement(announcement: {
  title: string; content: string; targetAudience: string;
}): Promise<HODAnnouncement> {
  const { data } = await backendApi.post<HODAnnouncement>('/hod/announcements', {
    title: announcement.title, content: announcement.content, target_audience: announcement.targetAudience,
  });
  return data;
}
