/**
 * Students API Service
 *
 * Handles student management, dashboard, grades, fees, attendance, and related operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from '../backendApi';

// ============================================================================
// CORE TYPES
// ============================================================================

export interface ActivityItem {
  id: string;
  type: string;
  description: string;
  timestamp: string;
  score?: string;
  amount?: string;
  metadata?: Record<string, unknown>;
}

export interface Student {
  id: string;
  tenant_id: string;
  organization_id: string;
  admission_number: string;
  first_name: string;
  middle_name?: string | null;
  last_name: string;
  preferred_name?: string | null;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  nationality?: string | null;
  national_id?: string | null;
  photo_url?: string | null;
  current_status: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
  enrollment_date: string;
  graduation_date?: string | null;
  withdrawal_date?: string | null;
  withdrawal_reason?: string | null;
  special_needs?: string | null;
  notes?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
}

// CreateStudentInput, StudentFormValues and the form->DTO mapper live in
// ./create-input (kept separate so this file stays under the portal 300-line
// gate). The barrel re-exports them, so `studentsApi.CreateStudentInput`
// imports still resolve.
import type { CreateStudentInput } from './create-input';

export interface UpdateStudentInput extends Partial<CreateStudentInput> {
  admission_number?: string;
  photo_url?: string;
  current_status?: 'active' | 'graduated' | 'withdrawn' | 'transferred' | 'suspended';
  graduation_date?: string;
  withdrawal_date?: string;
  withdrawal_reason?: string;
}

export interface StudentsListParams {
  organizationId?: string;
  status?: Student['current_status'];
  search?: string;
  gradeLevel?: string;
  classId?: string;
  limit?: number;
  offset?: number;
}

// ============================================================================
// CORE STUDENT OPERATIONS
// ============================================================================

/**
 * Fetch list of students with filters
 */
export async function fetchStudents(params: StudentsListParams = {}): Promise<{
  students: Student[];
  total: number;
}> {
  const page = params.offset && params.limit ? Math.floor(params.offset / params.limit) + 1 : 1;
  // F-043: backend now returns a single envelope { success, data: Student[], meta }.
  // The backendApi response interceptor unwraps the envelope and returns the
  // bare `data` array, so `data` here is Student[] (not the old { data, meta }).
  const { data } = await backendApi.get<Student[]>('/students', {
    params: {
      page,
      limit: params.limit,
      search: params.search,
      status: params.status,
      class_id: params.classId,
    },
  });

  const students = Array.isArray(data) ? data : [];
  return {
    students,
    total: students.length,
  };
}

/** Fetch single student by ID */
export async function fetchStudentById(id: string): Promise<Student> {
  const { data } = await backendApi.get<Student>(`/students/${id}`);
  return data;
}

/** Create new student */
export async function createStudent(input: CreateStudentInput): Promise<Student> {
  const { data } = await backendApi.post<Student>('/students', input);
  return data;
}

/**
 * Update existing student
 */
export async function updateStudent(id: string, input: UpdateStudentInput): Promise<Student> {
  const { data } = await backendApi.patch<Student>(`/students/${id}`, input);
  return data;
}

/** Soft delete student */
export async function deleteStudent(id: string): Promise<void> {
  await backendApi.delete(`/students/${id}`);
}

/** Get student statistics */
export async function getStudentStats(_organizationId?: string): Promise<{ total: number }> {
  const { data } = await backendApi.get<{ total: number }>('/students/stats');
  return data;
}

/**
 * Bulk import students via POST /students/bulk-import (BulkImportStudentsDto
 * { students }). Legacy POST /students/bulk is a 404. Maps the backend
 * { successful, failed, errors } summary to { success, failed, errors }.
 */
export async function bulkImportStudents(
  students: CreateStudentInput[],
): Promise<{ success: number; failed: number; errors?: string[] }> {
  type ImportResult = { successful: number; failed: number; errors?: { row: number; message: string }[] };
  const { data } = await backendApi.post<ImportResult>('/students/bulk-import', { students });
  return {
    success: data.successful ?? 0,
    failed: data.failed ?? 0,
    errors: data.errors?.map((e) => `Row ${e.row + 1}: ${e.message}`),
  };
}

/** Fetch students for CSV export via the backend export endpoint. */
export async function fetchStudentsForExport(schoolId: string): Promise<Record<string, unknown>[]> {
  // Backend uses tenantId param - schoolId maps to tenant context
  const { data } = await backendApi.get<Record<string, unknown>[]>('/export/students/json', {
    params: { tenantId: schoolId }
  });
  return data || [];
}

/**
 * Fetch staff for CSV export
 * Uses backend export endpoint instead of direct Supabase calls
 */
export async function fetchStaffForExport(schoolId: string): Promise<Record<string, unknown>[]> {
  // Backend uses tenantId param - schoolId maps to tenant context
  const { data } = await backendApi.get<Record<string, unknown>[]>('/export/staff/json', {
    params: { tenantId: schoolId }
  });
  return data || [];
}

/**
 * Fetch lightweight students list for dropdowns (reports, selectors)
 */
export async function fetchStudentsBasicList(): Promise<Array<{
  id: string;
  admission_number: string;
  full_name: string;
}>> {
  // There is no /students/basic-list endpoint (it would be captured by the
  // /students/:id route and 400 on the UUID pipe). Derive the lightweight list
  // from the paginated /students endpoint instead.
  interface RawStudent {
    id: string;
    admission_number?: string;
    first_name?: string;
    last_name?: string;
    full_name?: string;
  }
  const { data } = await backendApi.get<RawStudent[] | { data?: RawStudent[] }>(
    '/students',
    { params: { limit: 100 } },
  );
  const rows: RawStudent[] = Array.isArray(data)
    ? data
    : Array.isArray((data as { data?: RawStudent[] })?.data)
      ? (data as { data: RawStudent[] }).data
      : [];
  return rows.map((s) => ({
    id: s.id,
    admission_number: s.admission_number ?? '',
    full_name:
      s.full_name ?? `${s.first_name ?? ''} ${s.last_name ?? ''}`.trim(),
  }));
}

// ============================================================================
// STUDENT SERVICES (Certificates, Achievements, Counseling)
// ============================================================================

export interface CounselingSessionInput {
  student_id: string;
  counselor_id: string;
  session_date: string;
  reason: string; // required by backend CreateCounselingSessionDto
  session_type?: string;
  notes?: string;
  [key: string]: unknown;
}

/**
 * Fetch certificates for a student
 */
export async function fetchStudentCertificates(studentId?: string) {
  if (!studentId) return [];
  const { data } = await backendApi.get(`/students/${studentId}/certificates`);
  return data;
}

/**
 * Fetch achievements for a student
 */
export async function fetchStudentAchievements(studentId?: string) {
  if (!studentId) return [];
  const { data } = await backendApi.get(`/students/${studentId}/achievements`);
  return data;
}

/**
 * Fetch counseling sessions for a student or counselor
 */
export async function fetchCounselingSessions(studentId?: string, counselorId?: string) {
  const { data } = await backendApi.get('/students/counseling/sessions', {
    params: { studentId, counselorId },
  });
  return data;
}

/**
 * Create a counseling session
 */
export async function createCounselingSession(session: CounselingSessionInput) {
  const { data } = await backendApi.post('/students/counseling/sessions', session);
  return data;
}

// ============================================================================
// IMPORT STUDENTS (via Backend)
// ============================================================================

export interface StudentImportRecord {
  email?: string;
  admission_number: string;
  full_name: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
}

/**
 * Get current user context for import operations
 */
export async function getCurrentUserContext(): Promise<{
  userId: string;
  tenant_id: string;
  school_id?: string;
}> {
  const { data } = await backendApi.get<{
    userId: string;
    tenant_id: string;
    school_id?: string;
  }>('/auth/context');
  return data;
}

/** Import students via POST /students/bulk-import ({ students } body). */
export async function importStudentsViaEdgeFunction(
  students: StudentImportRecord[]
): Promise<{ successful: number; failed: number; context: unknown }> {
  const { data } = await backendApi.post<{ successful: number; failed: number; context: unknown }>(
    '/students/bulk-import',
    { students }
  );
  return data;
}
