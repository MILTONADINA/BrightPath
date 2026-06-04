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
  // Icon and Color will be handled by the UI based on type
  score?: string;
  amount?: string;
  metadata?: Record<string, unknown>;
}

// ... existing code ...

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

export interface CreateStudentInput {
  organization_id: string;
  first_name: string;
  middle_name?: string;
  last_name: string;
  preferred_name?: string;
  date_of_birth: string;
  gender: 'male' | 'female' | 'other';
  nationality?: string;
  national_id?: string;
  enrollment_date: string;
  special_needs?: string;
  notes?: string;
}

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
  const { data } = await backendApi.get<{ data: Student[]; meta: { total: number } }>('/students', {
    params: {
      page,
      limit: params.limit,
      search: params.search,
      status: params.status,
      class_id: params.classId,
    },
  });

  return {
    students: data.data,
    total: data.meta.total,
  };
}

/**
 * Fetch single student by ID
 */
export async function fetchStudentById(id: string): Promise<Student> {
  const { data } = await backendApi.get<Student>(`/students/${id}`);
  return data;
}

/**
 * Create new student
 */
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

/**
 * Soft delete student
 */
export async function deleteStudent(id: string): Promise<void> {
  await backendApi.delete(`/students/${id}`);
}

/**
 * Get student statistics
 */
export async function getStudentStats(_organizationId?: string): Promise<{ total: number }> {
  const { data } = await backendApi.get<{ total: number }>('/students/stats');
  return data;
}

/**
 * Bulk import students
 */
export async function bulkImportStudents(students: CreateStudentInput[]): Promise<Student[]> {
  const { data } = await backendApi.post<Student[]>('/students/bulk', { students });
  return data;
}

/**
 * Fetch students for CSV export
 * Uses backend export endpoint instead of direct Supabase calls
 */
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
  const { data } = await backendApi.get<Array<{
    id: string;
    admission_number: string;
    full_name: string;
  }>>('/students/basic-list');
  return data || [];
}

// ============================================================================
// STUDENT SERVICES (Certificates, Achievements, Counseling)
// ============================================================================

export interface CounselingSessionInput {
  student_id: string;
  counselor_id: string;
  session_date: string;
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

/**
 * Import students via backend
 *
 * Posts to POST /students/bulk-import (students-profile.controller.ts),
 * whose body matches BulkImportStudentsDto ({ students }) and whose
 * response is { successful, failed, context }.
 */
export async function importStudentsViaEdgeFunction(
  students: StudentImportRecord[]
): Promise<{ successful: number; failed: number; context: unknown }> {
  const { data } = await backendApi.post<{ successful: number; failed: number; context: unknown }>(
    '/students/bulk-import',
    { students }
  );
  return data;
}

// ============================================================================
