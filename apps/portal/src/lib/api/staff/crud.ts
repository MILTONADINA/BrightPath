/**
 * Staff API - CRUD, Assignments & Leave Management
 */

import { backendApi } from '../backendApi';
import { assertWithinMaterializationLimit, fetchAllNumberedRows } from '@/lib/api/pagination';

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
  date_of_birth: string | null;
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
  salary?: string | null;
  created_at: string;
  updated_at: string;
  users?: {
    first_name?: string;
    last_name?: string;
    avatar_url?: string;
    email?: string;
    phone?: string;
  } | null;
  profiles?: {
    full_name?: string | null;
    avatar_url?: string | null;
    email?: string | null;
  } | null;
  subject_assignments?: StaffAssignment[];
}

export interface StaffAssignment {
  id: string;
  /** subject_assignments.teacher_user_id: the teacher's users.id. */
  teacher_user_id: string;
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

function requireStaffPage(value: unknown): StaffPage {
  const page = value as Partial<StaffPage> | null;
  const meta = page?.meta;
  if (
    !page ||
    !Array.isArray(page.data) ||
    !meta ||
    !Number.isInteger(meta.total) ||
    meta.total < 0 ||
    !Number.isInteger(meta.page) ||
    meta.page < 1 ||
    !Number.isInteger(meta.limit) ||
    meta.limit < 1
  ) {
    throw new Error('Staff directory response omitted authoritative pagination metadata');
  }
  return { data: page.data, meta };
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
  return requireStaffPage(data);
}

export async function fetchStaff(params: StaffListParams): Promise<Staff[]> {
  return (await fetchStaffPage(params)).data;
}

export async function fetchAllStaff(params: StaffListParams = {}): Promise<Staff[]> {
  return fetchAllNumberedRows<Staff>((page) => fetchStaffPage({ ...params, page, limit: 100 }), {
    maxRows: 10_000,
    resource: 'Staff directory',
  });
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

/**
 * POST /staff and PATCH /staff/:id require an `Idempotency-Key` header naming
 * one intent (ZERO_OR_ONE): without it the backend refuses the write. A caller
 * retrying the same intent passes the same key; by default each call is a new
 * intent.
 */
export async function createStaff(
  input: CreateStaffPayload,
  idempotencyKey: string = crypto.randomUUID(),
): Promise<CreateStaffResult> {
  const { data } = await backendApi.post<CreateStaffResult>('/staff', input, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return data;
}

export async function updateStaff(
  id: string,
  input: UpdateStaffInput,
  idempotencyKey: string = crypto.randomUUID(),
) {
  const { data } = await backendApi.patch(`/staff/${id}`, input, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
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

export async function fetchAllStaffAssignments(staff: Staff[]): Promise<StaffAssignment[]> {
  const pages = await Promise.all(staff.map((member) => fetchStaffAssignments(member.id)));
  const rows = pages.flat();
  assertWithinMaterializationLimit(rows.length, {
    maxRows: 10_000,
    resource: 'Teacher assignments',
  });
  return rows;
}
