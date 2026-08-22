/**
 * Staff API - CRUD, Assignments & Leave Management
 */

import { backendApi } from '../backendApi';
import { calendarDayDistance } from '@/lib/date/tenant-day';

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
  department?: string | null;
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
  users?: { first_name?: string; last_name?: string; avatar_url?: string; email?: string; phone?: string } | null;
  profiles?: { full_name?: string | null; avatar_url?: string | null; email?: string | null } | null;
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
  subjects?: { id: string; name: string; code: string };
  classes?: { id: string; name: string; level: number; stream: string };
}

export interface LeaveRequest {
  id: string;
  staff_id: string;
  leave_type: 'annual' | 'sick' | 'maternity' | 'paternity' | 'bereavement' | 'study' | 'unpaid' | 'other';
  start_date: string;
  end_date: string;
  // R58: the backend `staff_leave_requests` row's day-count column is
  // `total_days`; the leave pages render `days_count`. fetchLeaveRequests remaps
  // total_days -> days_count at the boundary so both read fields stay populated.
  days_count: number;
  total_days?: number;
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

// Query params accepted by GET /staff (consumed by useStaff / staffKeys /
// fetchStaff). Includes the legacy filter aliases existing callers already pass
// (status<->employmentStatus, isTeaching<->isTeachingStaff, role) so the public
// type matches real usage; fetchStaff only forwards the keys the backend reads.
export interface StaffListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  employmentStatus?: string;
  department?: string;
  employmentType?: string;
  isTeaching?: boolean;
  isTeachingStaff?: boolean;
  role?: string;
  organizationId?: string;
}

export interface StaffPage {
  data: Staff[];
  meta: { total: number; page: number; limit: number };
}

// PATCH /staff/:id whitelists the REAL snake_case `staff` columns (see
// UpdateStaffDto). updateStaff() PATCHes a Partial<Staff>, so the edit-staff
// dialog must send that same snake_case column shape — not a {staff,profile}
// wrapper.
export type UpdateStaffInput = Partial<Staff>;

export async function fetchStaffPage(params: StaffListParams): Promise<StaffPage> {
  const page = params.page ?? 1;
  const limit = params.limit ?? 25;
  const isTeachingStaff = params.isTeachingStaff ?? params.isTeaching;
  const { data } = await backendApi.get('/staff', {
    params: { page, limit, search: params.search, isTeachingStaff },
  });
  if (Array.isArray(data)) {
    return { data, meta: { total: data.length, page, limit } };
  }
  const response = data as Partial<StaffPage>;
  return {
    data: response.data ?? [],
    meta: response.meta ?? { total: response.data?.length ?? 0, page, limit },
  };
}

export async function fetchStaff(params: StaffListParams): Promise<Staff[]> {
  return (await fetchStaffPage(params)).data;
}

export async function fetchStaffById(id: string): Promise<Staff> {
  const { data } = await backendApi.get<Staff>(`/staff/${id}`);
  return data;
}

// Mirrors the backend CreateStaffDto (camelCase). The global ValidationPipe
// (forbidNonWhitelisted) rejects any other key, so callers must send exactly
// these fields — not the snake_case staff row shape.
export interface CreateStaffPayload {
  fullName: string;
  email: string;
  role: string;
  organizationId?: string;
  // Optional to mirror CreateStaffDto (@IsOptional phone). Send `undefined`
  // (not "") when empty so the field is simply omitted from the body.
  phone?: string;
  hireDate: string;
  staffNumber?: string;
  departmentId?: string;
  designation?: string;
  employeeType?: string;
  dateOfBirth?: string;
  gender?: string;
}

export interface CreateStaffResult {
  id: string;
  user_id: string;
}

export async function createStaff(
  input: CreateStaffPayload,
): Promise<CreateStaffResult> {
  const { data } = await backendApi.post<CreateStaffResult>('/staff', input);
  return data;
}

export async function updateStaff(id: string, input: UpdateStaffInput) {
  const { data } = await backendApi.patch(`/staff/${id}`, input);
  return data;
}

export async function deleteStaff(id: string) {
  const { data } = await backendApi.delete(`/staff/${id}`);
  return data;
}

// ============================================
// Assignments
// ============================================

export async function assignSubjectToStaff(input: {
  staffId: string; subjectId: string; classId: string; academicYearId: string; isClassTeacher?: boolean;
}) {
  const { data } = await backendApi.post('/staff/assignments', input);
  return data;
}

export async function removeSubjectAssignment(assignmentId: string) {
  const { data } = await backendApi.delete(`/staff/assignments/${assignmentId}`);
  return data;
}

export async function fetchStaffAssignments(staffId: string, academicYearId?: string): Promise<StaffAssignment[]> {
  const { data } = await backendApi.get<StaffAssignment[]>(`/staff/${staffId}/assignments`, { params: { academicYearId } });
  return data;
}

// ============================================
// Leave Management
// ============================================

export async function createLeaveRequest(input: {
  leave_type: string; start_date: string; end_date: string; reason: string;
}): Promise<LeaveRequest> {
  // R49-02: the backend CreateLeaveRequestDto whitelists SNAKE_CASE fields plus
  // a REQUIRED total_days. The previous camelCase body (staffId/leaveType/…)
  // with no total_days was rejected by forbidNonWhitelisted -> 400 on every
  // submit (the dead "Request Leave" form). Send the DTO shape and derive
  // total_days from the inclusive date range (mirrors the LeaveRequestDialog).
  // staff_id is NOT sent: the @SkipRoles create endpoint is self-service and
  // resolves the caller's own staff PK server-side from the JWT (the client has
  // no valid staff UUID — the Supabase User has no staff_id, so any value sent
  // would be an empty string that @IsUUID rejected with a 400).
  // R121-35 / INV-TIME-001: leave dates are @db.Date calendar labels. Instant
  // subtraction can cross a device DST boundary and manufacture a day.
  const total_days = Math.abs(calendarDayDistance(input.start_date, input.end_date)) + 1;
  const { data } = await backendApi.post<LeaveRequest>('/staff/leave/requests', {
    leave_type: input.leave_type,
    start_date: input.start_date,
    end_date: input.end_date,
    total_days,
    reason: input.reason,
  });
  return data;
}

export async function approveLeaveRequest(requestId: string, _approvedBy?: string): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${requestId}/approve`);
  return data;
}

export async function rejectLeaveRequest(requestId: string, _approvedBy: string, reason: string): Promise<LeaveRequest> {
  const { data } = await backendApi.post<LeaveRequest>(`/staff/leave/requests/${requestId}/reject`, { reason });
  return data;
}

// R58: map the raw backend row (day count column `total_days`) to `days_count`,
// the field every leave page renders. Single-sourced here so both render sites
// (LeaveManagementComponents + LeaveManagement) stay in lockstep.
function mapLeaveDays(r: LeaveRequest): LeaveRequest {
  return { ...r, days_count: r.days_count ?? r.total_days ?? 0 };
}

export async function fetchLeaveRequests(params: { staffId?: string; status?: LeaveRequest['status']; year?: number }): Promise<LeaveRequest[]> {
  // Defence-in-depth: 'all' is a UI sentinel for "no filter"; never forward it as
  // a literal status or the backend matches zero rows.
  const status = params.status && (params.status as string) !== 'all' ? params.status : undefined;
  if (params.staffId) {
    const { data } = await backendApi.get<LeaveRequest[]>(`/staff/leave/requests/staff/${params.staffId}`);
    const rows = data.map(mapLeaveDays);
    if (status) return rows.filter((r) => r.status === status);
    return rows;
  } else {
    const { data } = await backendApi.get<LeaveRequest[]>('/staff/leave/requests', { params: { status } });
    return data.map(mapLeaveDays);
  }
}

export async function getStaffLeaveBalance(staffId: string, _year?: number) {
  const { data } = await backendApi.get(`/staff/leave/balance/${staffId}`);
  return data;
}
