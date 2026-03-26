/**
 * Staff API Service
 *
 * Handles staff management, assignments, leave requests, and department operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Staff {
  id: string;
  tenant_id: string;
  organization_id: string;
  user_id: string;
  staff_number: string;
  employee_type: 'full_time' | 'part_time' | 'contract' | 'intern' | 'consultant';
  designation: string;
  department: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  national_id?: string;
  phone: string;
  phone_secondary?: string;
  address?: string;
  emergency_contact_name?: string;
  emergency_contact_phone?: string;
  emergency_contact_relationship?: string;
  hire_date: string;
  probation_end_date?: string;
  employment_status: 'active' | 'on_leave' | 'suspended' | 'terminated' | 'probation';
  contract_end_date?: string;
  resignation_date?: string;
  termination_date?: string;
  termination_reason?: string;
  tsc_number?: string;
  bank_name?: string;
  bank_account_number?: string;
  bank_branch?: string;
  tax_pin?: string;
  nssf_number?: string;
  nhif_number?: string;
  salary?: number;
  created_at: string;
  updated_at: string;
  users?: {
    first_name?: string;
    last_name?: string;
    avatar_url?: string;
    email?: string;
  };
  profiles?: {
    full_name?: string;
    avatar_url?: string;
    email?: string;
  };
  subject_assignments?: StaffAssignment[];
}

export interface StaffAssignment {
  id: string;
  staff_id: string;
  subject_id: string;
  class_id: string;
  academic_year_id: string;
  term_id?: string;
  is_class_teacher: boolean;
  created_at: string;
  subjects?: {
    id: string;
    name: string;
    code: string;
  };
  classes?: {
    id: string;
    name: string;
    level: number;
    stream: string;
  };
}

export interface LeaveRequest {
  id: string;
  staff_id: string;
  leave_type: 'annual' | 'sick' | 'maternity' | 'paternity' | 'compassionate' | 'study' | 'unpaid';
  start_date: string;
  end_date: string;
  days_count: number;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  approved_by?: string;
  approved_at?: string;
  rejection_reason?: string;
  created_at: string;
  staff?: Staff;
}

// ============================================
// Staff CRUD
// ============================================

export async function fetchStaff(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  department?: string;
  employmentType?: string;
  isTeaching?: boolean;
  organizationId?: string;
}) {
  const { data } = await backendApi.get('/staff', {
    params: {
      page: params.page,
      limit: params.limit,
      search: params.search,
      employmentStatus: params.status,
      department: params.department,
      employmentType: params.employmentType,
      organizationId: params.organizationId,
    },
  });
  return data;
}

export async function fetchStaffById(id: string): Promise<Staff> {
  const { data } = await backendApi.get<Staff>(`/staff/${id}`);
  return data;
}

export async function createStaff(
  input: Partial<Staff> & { fullName: string; email: string; departmentId?: string }
) {
  const { data } = await backendApi.post('/staff', input);
  return data;
}

export async function updateStaff(id: string, input: Partial<Staff>) {
  const { data } = await backendApi.patch(`/staff/${id}`, input);
  return data;
}

export async function deleteStaff(id: string) {
  return updateStaff(id, {
    employment_status: 'terminated',
    termination_date: new Date().toISOString(),
  });
}

// ============================================
// Assignments
// ============================================

export async function assignSubjectToStaff(input: {
  staffId: string;
  subjectId: string;
  classId: string;
  academicYearId: string;
  isClassTeacher?: boolean;
}) {
  const { data } = await backendApi.post('/staff/assignments', input);
  return data;
}

export async function removeSubjectAssignment(assignmentId: string) {
  const { data } = await backendApi.delete(`/staff/assignments/${assignmentId}`);
  return data;
}

export async function fetchStaffAssignments(
  staffId: string,
  academicYearId?: string
): Promise<StaffAssignment[]> {
  const { data } = await backendApi.get<StaffAssignment[]>(`/staff/${staffId}/assignments`, {
    params: { academicYearId },
  });
  return data;
}

// ============================================
// Leave Management
// ============================================

export async function createLeaveRequest(input: {
  staff_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string;
}): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>('/staff/leave/requests', {
    staffId: input.staff_id,
    leaveType: input.leave_type,
    startDate: input.start_date,
    endDate: input.end_date,
    reason: input.reason,
  });
  return data;
}

export async function approveLeaveRequest(
  requestId: string,
  _approvedBy?: string
): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(
    `/staff/leave/requests/${requestId}/approve`
  );
  return data;
}

export async function rejectLeaveRequest(
  requestId: string,
  _approvedBy: string,
  reason: string
): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(
    `/staff/leave/requests/${requestId}/reject`,
    { reason }
  );
  return data;
}

export async function fetchLeaveRequests(params: {
  staffId?: string;
  status?: LeaveRequest['status'];
  year?: number;
}) {
  if (params.staffId) {
    const { data } = await backendApi.get<LeaveRequest[]>(
      `/staff/leave/requests/staff/${params.staffId}`
    );
    if (params.status) {
      return data.filter((r) => r.status === params.status);
    }
    return data;
  } else {
    const { data } = await backendApi.get('/staff/leave/requests', {
      params: { status: params.status },
    });
    return data;
  }
}

export async function getStaffLeaveBalance(staffId: string, _year?: number) {
  const { data } = await backendApi.get(`/staff/leave/balance/${staffId}`);
  return data;
}

// ============================================
// User Roles
// ============================================

export interface UserRole {
  role: string;
  school_id?: string;
  tenant_id?: string;
  department_id?: string;
  is_hod?: boolean;
}

export async function fetchUserRoles(userId: string): Promise<UserRole[]> {
  const { data } = await backendApi.get<UserRole[]>(`/users/${userId}/roles`);
  return data;
}

export async function fetchUserMaxRoleLevel(userId: string): Promise<number> {
  const { data } = await backendApi.get<{ maxLevel: number }>(`/users/${userId}/max-role-level`);
  return data.maxLevel;
}

// ============================================
// Departments
// ============================================

export interface Department {
  id: string;
  name: string;
  code: string;
  description: string | null;
  school_id: string;
  head_id: string | null;
  created_at: string;
  updated_at: string;
}

export async function fetchDepartments(
  _tenantId?: string,
  schoolId?: string
): Promise<Department[]> {
  const { data } = await backendApi.get<Department[]>('/departments', {
    params: { schoolId },
  });
  return data;
}

// ============================================
// Department Stats
// ============================================

export interface DepartmentStats {
  staffCount: number;
  coursesCount: number;
  activeAssessments: number;
  pendingGrades: number;
  passRate: number;
}

export async function fetchDepartmentStats(departmentId: string): Promise<DepartmentStats> {
  const { data } = await backendApi.get<DepartmentStats>(`/departments/${departmentId}/stats`);
  return data;
}

// ============================================
// Staff Statistics
// ============================================

export interface StaffStatistics {
  total: number;
  active: number;
  onLeave: number;
  teaching: number;
  nonTeaching: number;
  fullTime: number;
  partTime: number;
  contract: number;
}

export async function getStaffStatistics(_organizationId?: string): Promise<StaffStatistics> {
  const { data } = await backendApi.get<StaffStatistics>('/staff/stats');
  return data;
}

// ============================================================================
// HOD DEPARTMENT
// ============================================================================

export interface HODDepartment {
  id: string;
  department_id: string;
  department_name: string;
  staff_count: number;
  course_count: number;
}

export async function fetchUserHODDepartment(userId: string): Promise<HODDepartment | null> {
  try {
    const { data } = await backendApi.get<HODDepartment>(`/staff/${userId}/hod-department`);
    return data;
  } catch {
    return null;
  }
}

// ============================================================================
// DEPARTMENT PRESETS
// ============================================================================

export interface DepartmentPreset {
  id: string;
  name: string;
  code: string;
  category: string;
  description?: string;
}

export async function getSchoolInstitutionLevel(): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ level: string }>('/staff/institution-level');
    return data.level;
  } catch {
    return null;
  }
}

export async function fetchDepartmentPresets(
  level?: string
): Promise<DepartmentPreset[]> {
  const { data } = await backendApi.get<DepartmentPreset[]>('/staff/department-presets', {
    params: level ? { level } : undefined,
  });
  return data;
}

// ============================================================================
// HOD ASSIGNMENTS
// ============================================================================

export interface HODAssignment {
  id: string;
  tenant_id: string;
  department_id: string;
  department_name?: string;
  staff_id: string;
  staff_name?: string;
  academic_year_id: string;
  start_date: string;
  end_date?: string;
  is_active: boolean;
  created_at: string;
}

export async function assignHOD(
  departmentId: string,
  staffId: string,
  academicYearId: string
): Promise<HODAssignment> {
  const { data } = await backendApi.post<HODAssignment>('/staff/hod-assignments', {
    departmentId,
    staffId,
    academicYearId,
  });
  return data;
}

export async function fetchHODAssignments(
  departmentId?: string
): Promise<HODAssignment[]> {
  const { data } = await backendApi.get<HODAssignment[]>('/staff/hod-assignments', {
    params: departmentId ? { departmentId } : undefined,
  });
  return data;
}

// ============================================================================
// Department Stats & Management
// ============================================================================

export async function fetchDepartmentStatsBulk(
  departmentIds: string[]
): Promise<Record<string, { staffCount: number; coursesCount: number }>> {
  if (!departmentIds.length) return {};
  const { data } = await backendApi.post<
    Record<string, { staffCount: number; coursesCount: number }>
  >('/staff/departments/stats', { departmentIds });
  return data;
}

export async function fetchOrphanedHODsCount(): Promise<number> {
  try {
    const { data } = await backendApi.get<{ count: number }>('/staff/hod-assignments/orphaned-count');
    return data.count;
  } catch {
    return 0;
  }
}

export async function deleteDepartment(id: string): Promise<void> {
  await backendApi.delete(`/staff/departments/${id}`);
}

export async function fetchEligibleHODStaff(
  schoolId: string
): Promise<Array<{
  id: string;
  profile: { id: string; full_name: string; email: string } | null;
  user_roles: Array<{ role: string }>;
}>> {
  const { data } = await backendApi.get(`/staff/eligible-hod`, {
    params: { schoolId },
  });
  return data;
}

export async function fetchPendingInvitations(): Promise<Array<{
  id: string;
  tenant_id: string;
  invited_by: string | null;
  username: string;
  display_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  department_id: string | null;
  class_id: string | null;
  status: string;
  created_at: string;
  expires_at: string;
  accepted_at: string | null;
  tenant_note: string | null;
  temp_password: string | null;
}>> {
  const { data } = await backendApi.get('/invitations', {
    params: { status: 'pending' },
  });
  return data;
}
