/**
 * Students API Service
 *
 * Handles student management, dashboard, grades, fees, attendance, and related operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from '../backendApi';
import { assertScopeApplied, normalizeOrganizationScope } from './org-scope';
import { fetchAllWindowedRows } from '../pagination';
import { fetchStudents } from './list';
import { EMPTY_RECORD_PAGE } from './record-page-model';
import { fetchStudentRecordPage } from './record-pages';
export { OrganizationScopeUnsupportedError } from './org-scope';
export { fetchStudents };
export type { StudentsListParams } from './list';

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
  student_enrollments?: Array<{
    id: string;
    class_sections?: {
      id: string;
      classes?: { id: string; name: string } | null;
    } | null;
  }>;
  student_guardians?: Array<{
    guardians?: {
      first_name: string;
      last_name: string;
      phone_primary?: string | null;
    } | null;
  }>;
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
  /** Required by the backend when date_of_birth differs from the stored value (max 500). */
  date_of_birth_change_reason?: string;
}

// ============================================================================
// CORE STUDENT OPERATIONS
// ============================================================================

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

/**
 * Get student statistics.
 *
 * INV-TENANCY-003. `organizationId` used to be `_organizationId` — accepted,
 * named in the signature, and never transmitted. `GET /students/stats` counts
 * by `tenant_id` alone, so on a tenant holding two schools the number rendered
 * in one school's "Students" card was both schools' enrolment.
 *
 * The scope is now SENT, and the response must name the organization it
 * filtered by. Until the endpoint gains that dimension a scoped call fails
 * closed rather than returning the tenant total under a school heading. An
 * unscoped call (every live caller today) is unchanged.
 */
export interface StudentStatistics {
  total: number;
  active: number;
  suspended: number;
  newThisMonth: number;
  inactive: number;
  organization_id?: string | null;
}

export async function getStudentStats(organizationId?: string): Promise<StudentStatistics> {
  const scope = normalizeOrganizationScope(organizationId);
  if (!scope) {
    const { data } = await backendApi.get<StudentStatistics>('/students/stats');
    return data;
  }
  const { data } = await backendApi.get<StudentStatistics>('/students/stats', {
    params: { organization_id: scope },
  });
  return assertScopeApplied('Student statistics', scope, data);
}

/**
 * Bulk import students via POST /students/bulk-import (BulkImportStudentsDto
 * { students }). Legacy POST /students/bulk is a 404. Maps the backend
 * { successful, failed, errors } summary to { success, failed, errors }.
 */
export async function bulkImportStudents(
  students: CreateStudentInput[]
): Promise<{ success: number; failed: number; errors?: string[] }> {
  type ImportResult = {
    successful: number;
    failed: number;
    errors?: { row: number; message: string }[];
  };
  const { data } = await backendApi.post<ImportResult>('/students/bulk-import', { students });
  return {
    success: data.successful ?? 0,
    failed: data.failed ?? 0,
    errors: data.errors?.map((e) => `Row ${e.row + 1}: ${e.message}`),
  };
}

// CSV export reads live in ./exports (INV-TENANCY-003 refusal included); they
// are re-exported here so `@/lib/api/students` imports keep resolving.
export { fetchStudentsForExport, fetchStaffForExport } from './exports';

/**
 * Fetch lightweight students list for dropdowns (reports, selectors)
 */
export async function fetchStudentsBasicList(): Promise<
  Array<{
    id: string;
    admission_number: string;
    full_name: string;
  }>
> {
  // There is no /students/basic-list endpoint (it would be captured by the
  // /students/:id route and 400 on the UUID pipe). Derive the lightweight list
  // from the paginated /students endpoint instead.
  const { students } = await fetchStudents();
  return students.map((s) => ({
    id: s.id,
    admission_number: s.admission_number,
    full_name: `${s.first_name} ${s.last_name}`.trim(),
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
 * Fetch one page of certificates for a student (continue with meta.nextCursor)
 */
export async function fetchStudentCertificates(studentId?: string, cursor?: string) {
  if (!studentId) return EMPTY_RECORD_PAGE;
  return fetchStudentRecordPage<unknown>(`/students/${studentId}/certificates`, cursor);
}

/**
 * Fetch one page of achievements for a student (continue with meta.nextCursor)
 */
export async function fetchStudentAchievements(studentId?: string, cursor?: string) {
  if (!studentId) return EMPTY_RECORD_PAGE;
  return fetchStudentRecordPage<unknown>(`/students/${studentId}/achievements`, cursor);
}

/**
 * Fetch counseling sessions for a student or counselor
 */
export async function fetchCounselingSessions(studentId?: string, counselorId?: string) {
  // FR-009: namespace consumers retain these exports in the shared student
  // chunk. Fold away the operation itself, not merely its UI caller.
  if (import.meta.env.MODE !== 'development' && import.meta.env.MODE !== 'test') {
    throw new Error('RELEASE.OPERATION.DISABLED');
  }
  return fetchAllWindowedRows<unknown>((page, limit) =>
    backendApi.get<unknown[]>('/students/counseling/sessions', {
      params: { studentId, counselorId, page, limit },
    })
  );
}

/**
 * Create a counseling session
 */
export async function createCounselingSession(session: CounselingSessionInput) {
  if (import.meta.env.MODE !== 'development' && import.meta.env.MODE !== 'test') {
    throw new Error('RELEASE.OPERATION.DISABLED');
  }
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
