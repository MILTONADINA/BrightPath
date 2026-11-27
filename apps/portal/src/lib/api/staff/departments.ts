/**
 * Staff API - Roles, Departments, Stats, HOD Assignments & Invitations
 */

import { backendApi } from '../backendApi';
import { fetchAllNumberedRows, fetchAllRows } from '../pagination';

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

/** Raw row shape from GET /departments (unaliased Prisma `departments`). */
interface DepartmentApiRow {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  school_id: string | null;
  organization_id?: string | null;
  head_of_department_id: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface DepartmentPage {
  data: Department[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  summary: { total: number; withHeads: number; vacant: number };
}

interface DepartmentPageWire extends Omit<DepartmentPage, 'data'> {
  data: DepartmentApiRow[];
}

export interface DepartmentPageParams {
  schoolId?: string;
  name?: string;
  page?: number;
  limit?: number;
}

function mapDepartment(d: DepartmentApiRow): Department {
  return {
    id: d.id,
    name: d.name,
    code: d.code ?? '',
    description: d.description ?? null,
    school_id: d.school_id ?? d.organization_id ?? '',
    head_id: d.head_of_department_id ?? null,
    created_at: d.created_at ?? '',
    updated_at: d.updated_at ?? '',
  };
}

export async function fetchDepartmentPage(params: DepartmentPageParams = {}): Promise<DepartmentPage> {
  const { data } = await backendApi.get<DepartmentPageWire>('/departments', { params });
  return { ...data, data: data.data.map(mapDepartment) };
}

export async function fetchDepartments(_tenantId?: string, schoolId?: string): Promise<Department[]> {
  const rows = await fetchAllNumberedRows<DepartmentApiRow>((page) =>
    backendApi.get<DepartmentPageWire>('/departments', {
      params: { schoolId, page, limit: 100 },
    }),
    { resource: 'Department selector', maxRows: 10_000 },
  );
  return rows.map(mapDepartment);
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

export async function getStaffStatistics(
  organizationId?: string
): Promise<StaffStatistics> {
  // INV-TENANCY-003: the server validates this school against the caller's role
  // scope, then applies organization_id to all seven staff counts. Omitting it
  // remains the honest tenant-wide reading for a tenant-level dashboard.
  const { data } = await backendApi.get<StaffStatistics>('/staff/stats', {
    params: organizationId ? { organizationId } : undefined,
  });
  return data;
}

// ============================================================================
// HOD DEPARTMENT
// ============================================================================

export interface HODDepartment {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  type?: string | null;
  head_of_department_id?: string | null;
}

export async function fetchUserHODDepartment(_userId?: string): Promise<HODDepartment | null> {
  // Backend resolves the current HOD's department from the JWT (staff id + tenant).
  // NO try/catch: a `catch { return null }` here made an outage (5xx/403/expired
  // session) byte-identical to the honest-empty case, so the HOD dashboard told a
  // real HOD "you have not been assigned to a department yet". It also RESOLVED the
  // promise, which disarmed react-query's `retry: 2` and let `staleTime: 10min`
  // cache the false null for ten minutes of SPA navigation. The backend already
  // returns 200 + null body for a genuinely unassigned user, so `data ?? null`
  // alone covers empty; anything else is a real failure and must reach the caller.
  const { data } = await backendApi.get<HODDepartment>('/hod/department');
  return data ?? null;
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

export async function getSchoolInstitutionLevel(schoolId?: string): Promise<string | null> {
  if (!schoolId) return null;
  // INV-TRUTH-001: absent school context is the honest null above; a rejected
  // school read must not masquerade as "no institution level" / no presets.
  const { data } = await backendApi.get<{ type: string | null }>(`/organization/schools/${schoolId}/basic`);
  return data.type ?? null;
}

export async function fetchDepartmentPresets(level?: string): Promise<DepartmentPreset[]> {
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

/** Response of POST /principal/assign-hod (PrincipalHodService.assignHod). */
export interface AssignHODResult {
  id: string;
  tenant_id: string;
  department_id: string;
  hod_id: string;
  [key: string]: unknown;
}

export async function assignHOD(departmentId: string, hodId: string, reason?: string): Promise<AssignHODResult> {
  // Real endpoint: POST /principal/assign-hod (PrincipalHodController, AssignHodDto).
  // tenant_id is resolved server-side from the caller's JWT, never sent.
  const { data } = await backendApi.post<AssignHODResult>('/principal/assign-hod', {
    department_id: departmentId,
    hod_id: hodId,
    ...(reason ? { reason } : {}),
  });
  return data;
}

export async function fetchHODAssignments(departmentId?: string): Promise<HODAssignment[]> {
  return fetchAllRows<HODAssignment>((after) => backendApi.get('/staff/hod-assignments', {
    params: { departmentId, limit: 100, after },
  }), { resource: 'HOD assignment history' });
}

// ============================================================================
// Department Stats & Management
// ============================================================================

export async function fetchDepartmentStatsBulk(
  departmentIds: string[],
): Promise<Record<string, { staffCount: number; coursesCount: number }>> {
  if (!departmentIds.length) return {};
  // No bulk backend route exists; aggregate per-department GET /departments/:id/stats.
  // INV-TRUTH-001: Promise.all must reject if any read fails; per-id zero
  // substitution rendered a partial outage as real staff/course counts.
  const entries = await Promise.all(
    departmentIds.map(async (id): Promise<[string, { staffCount: number; coursesCount: number }]> => {
      const { data } = await backendApi.get<DepartmentStats>(`/departments/${id}/stats`);
      return [id, { staffCount: data.staffCount, coursesCount: data.coursesCount }];
    }),
  );
  return Object.fromEntries(entries);
}

export async function fetchOrphanedHODsCount(): Promise<number> {
  // INV-TRUTH-001: a failed audit read cannot prove there are zero orphaned HODs.
  const { data } = await backendApi.get<{ count: number }>('/staff/hod-assignments/orphaned-count');
  return data.count;
}

export async function deleteDepartment(id: string): Promise<void> {
  await backendApi.delete(`/departments/${id}`);
}

export async function fetchEligibleHODStaff(schoolId: string): Promise<Array<{
  id: string; profile: { id: string; full_name: string; email: string } | null; user_roles: Array<{ role: string }>;
}>> {
  const { data } = await backendApi.get(`/staff/eligible-hod`, { params: { schoolId } });
  return data;
}

export interface PendingInvitationPage {
  data: Array<{
    id: string; tenant_id: string; invited_by: string | null; username: string; display_name: string;
    email: string | null; phone: string | null; role: string; department_id: string | null;
    class_id: string | null; status: string; created_at: string; expires_at: string;
    accepted_at: string | null; tenant_note: string | null; version: string; // feature 96 CAS base_version
  }>;
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

/** One cursor page of pending invitations; pass meta.nextCursor to continue. */
export async function fetchPendingInvitations(cursor?: string): Promise<PendingInvitationPage> {
  const { data } = await backendApi.get('/invitations', {
    params: { status: 'pending', ...(cursor ? { cursor } : {}) },
  });
  return data;
}
