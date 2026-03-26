/**
 * Enrollments API Service
 *
 * Handles student enrollments and class registrations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

export interface Enrollment {
  id: string;
  tenant_id: string;
  student_id: string;
  class_section_id: string;
  grade_level_id: string;
  academic_year_id: string;
  term_id?: string;
  enrollment_date: string;
  status: 'pending' | 'active' | 'completed' | 'withdrawn' | 'transferred' | 'enrolled';
  withdrawal_date?: string;
  withdrawal_reason?: string;
  created_at: string;
  updated_at: string;
  students?: {
    id: string;
    first_name: string;
    last_name: string;
    admission_number: string;
  };
  class_sections?: {
    id: string;
    name: string;
    grade_level?: { id: string; name: string };
  };
}

export interface EnrollmentFormData {
  student_id: string;
  class_section_id: string;
  grade_level_id: string;
  academic_year_id: string;
  term_id?: string;
  enrollment_date?: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchEnrollments(filters?: {
  classSectionId?: string;
  academicYearId?: string;
  status?: Enrollment['status'];
}): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>('/enrollments', {
    params: filters,
  });
  return data;
}

export async function fetchEnrollmentsByStudent(studentId: string): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/student/${studentId}`);
  return data;
}

export async function fetchClassEnrollments(
  classSectionId: string,
  status: Enrollment['status'] = 'active'
): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/class/${classSectionId}`, {
    params: { status },
  });
  return data;
}

export async function fetchStudentEnrollmentsWithDetails(
  studentId: string,
  _tenantId?: string
): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(
    `/enrollments/student/${studentId}/detailed`
  );
  return data;
}

export async function fetchClassEnrollmentsWithDetails(
  classSectionId: string,
  _tenantId: string,
  status: Enrollment['status'] = 'enrolled'
): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(
    `/enrollments/class/${classSectionId}/detailed`,
    { params: { status } }
  );
  return data;
}

export async function fetchClassEnrollmentStats(
  classSectionId: string,
  _tenantId?: string
): Promise<{
  total: number;
  active: number;
  pending: number;
  withdrawn: number;
  capacity?: number;
}> {
  const { data } = await backendApi.get<{
    total: number;
    active: number;
    pending: number;
    withdrawn: number;
    capacity?: number;
  }>(`/enrollments/class/${classSectionId}/stats`);
  return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createEnrollment(
  data: EnrollmentFormData,
  _tenantId?: string
): Promise<Enrollment> {
  const { data: enrollment } = await backendApi.post<Enrollment>('/enrollments', data);
  return enrollment;
}

export async function bulkEnroll(
  enrollments: EnrollmentFormData[],
  _tenantId?: string
): Promise<Enrollment[]> {
  const { data } = await backendApi.post<Enrollment[]>('/enrollments/bulk', { enrollments });
  return data;
}

export async function withdrawEnrollment(id: string, reason: string): Promise<void> {
  await backendApi.post(`/enrollments/${id}/withdraw`, { reason });
}

export async function transferEnrollment(
  id: string,
  newClassSectionId: string,
  newGradeLevelId?: string
): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>(`/enrollments/${id}/transfer`, {
    newClassSectionId,
    newGradeLevelId,
  });
  return data;
}

export async function promoteEnrollments(
  fromClassSectionId: string,
  toClassSectionId: string,
  toGradeLevelId: string,
  academicYearId: string
): Promise<{ promoted: number; failed: number }> {
  const { data } = await backendApi.post<{ promoted: number; failed: number }>(
    '/enrollments/promote',
    { fromClassSectionId, toClassSectionId, toGradeLevelId, academicYearId }
  );
  return data;
}

export async function getEnrollmentStats(academicYearId?: string): Promise<{
  total: number;
  active: number;
  withdrawn: number;
}> {
  const { data } = await backendApi.get<{
    total: number;
    active: number;
    withdrawn: number;
  }>('/enrollments/stats', { params: { academicYearId } });
  return data;
}

// ============================================
// Bulk Operations with Auth
// ============================================

export async function bulkEnrollWithAuth(
  studentIds: string[],
  classSectionId: string,
  academicYearId: string
): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<{ success: number; failed: number }>(
    '/enrollments/bulk-enroll',
    { studentIds, classSectionId, academicYearId }
  );
  return data;
}

export async function bulkPromoteWithAuth(
  enrollmentIds: string[],
  newClassSectionId: string,
  newAcademicYearId: string
): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<{ success: number; failed: number }>(
    '/enrollments/bulk-promote',
    { enrollmentIds, newClassSectionId, newAcademicYearId }
  );
  return data;
}

// ============================================
// Detailed Enrollment CRUD for Hook Refactoring
// ============================================

export async function checkExistingEnrollment(
  studentId: string,
  classSectionId: string,
  academicYearId: string,
  status = 'active'
): Promise<Enrollment | null> {
  const { data } = await backendApi.get<Enrollment | null>('/enrollments/check', {
    params: { studentId, classSectionId, academicYearId, status },
  });
  return data;
}

export async function getClassCapacity(
  classSectionId: string,
  _tenantId?: string
): Promise<number> {
  const { data } = await backendApi.get<{ capacity: number }>(
    `/classes/${classSectionId}/capacity`
  );
  return data.capacity;
}

export async function getActiveEnrollmentCount(
  classSectionId: string,
  _tenantId?: string
): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(
    `/enrollments/class/${classSectionId}/count`
  );
  return data.count;
}

export async function createEnrollmentWithTenant(
  enrollmentData: EnrollmentFormData,
  _tenantId?: string
): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>('/enrollments', enrollmentData);
  return data;
}

export async function getEnrollmentById(
  id: string,
  _tenantId?: string
): Promise<Enrollment | null> {
  const { data } = await backendApi.get<Enrollment | null>(`/enrollments/${id}`);
  return data;
}

export async function updateEnrollmentById(
  id: string,
  _tenantId: string,
  updates: Partial<Enrollment>
): Promise<Enrollment> {
  const { data } = await backendApi.patch<Enrollment>(`/enrollments/${id}`, updates);
  return data;
}

export async function completeEnrollment(id: string, _tenantId?: string): Promise<void> {
  await backendApi.post(`/enrollments/${id}/complete`);
}

export async function createTransferEnrollment(
  studentId: string,
  newClassId: string,
  gradeLevelId: string,
  academicYearId: string,
  _tenantId?: string
): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>('/enrollments/transfer-new', {
    studentId,
    newClassId,
    gradeLevelId,
    academicYearId,
  });
  return data;
}

export async function deleteEnrollmentById(id: string, _tenantId?: string): Promise<void> {
  await backendApi.delete(`/enrollments/${id}`);
}

export async function bulkEnrollStudents(
  studentIds: string[],
  classSectionId: string,
  gradeLevelId: string,
  academicYearId: string,
  _tenantId?: string
): Promise<{ enrolled: Enrollment[]; failed: string[] }> {
  const { data } = await backendApi.post<{ enrolled: Enrollment[]; failed: string[] }>(
    '/enrollments/bulk-students',
    { studentIds, classSectionId, gradeLevelId, academicYearId }
  );
  return data;
}

// ============================================
// Batch Operations API
// ============================================

export interface BatchEnrollResult {
  studentId: string;
  success: boolean;
  enrollmentId?: string;
  error?: string;
}

export async function batchEnrollStudents(params: {
  studentIds: string[];
  classSectionId: string;
  gradeLevelId: string;
  academicYearId: string;
}): Promise<BatchEnrollResult[]> {
  const { data } = await backendApi.post<BatchEnrollResult[]>(
    '/enrollments/batch-enroll',
    params
  );
  return data;
}

export interface BatchPromoteResult {
  enrollmentId: string;
  success: boolean;
  newEnrollmentId?: string;
  error?: string;
}

export async function batchPromoteStudents(params: {
  enrollmentIds: string[];
  toClassSectionId: string;
  toGradeLevelId: string;
  academicYearId: string;
}): Promise<BatchPromoteResult[]> {
  const { data } = await backendApi.post<BatchPromoteResult[]>(
    '/enrollments/batch-promote',
    params
  );
  return data;
}

export interface BatchWithdrawResult {
  enrollmentId: string;
  success: boolean;
  error?: string;
}

export async function batchWithdrawStudents(
  enrollmentIds: string[],
  reason: string
): Promise<BatchWithdrawResult[]> {
  const { data } = await backendApi.post<BatchWithdrawResult[]>('/enrollments/batch-withdraw', {
    enrollmentIds,
    reason,
  });
  return data;
}

// ============================================
// School/Tenant Lookup
// ============================================

/**
 * Get school ID from tenant (returns primary school/institution of the tenant)
 */
export async function fetchSchoolIdByTenant(_tenantId?: string): Promise<string | null> {
  try {
    const { data } = await backendApi.get<{ school_id: string | null }>('/organization/school');
    return data?.school_id || null;
  } catch {
    return null;
  }
}

// ============================================================================
// BATCH OPERATIONS
// ============================================================================

export interface BatchOperation {
  id: string;
  tenant_id: string;
  type: 'enrollment' | 'promotion' | 'transfer' | 'withdrawal';
  status: 'pending' | 'processing' | 'completed' | 'failed';
  total_records: number;
  processed_records: number;
  error_count: number;
  started_at?: string;
  completed_at?: string;
  created_by: string;
  created_at: string;
}

export async function fetchBatchOperations(
  type?: BatchOperation['type'],
  status?: BatchOperation['status']
): Promise<BatchOperation[]> {
  const { data } = await backendApi.get<BatchOperation[]>('/enrollments/batch-operations', {
    params: { type, status },
  });
  return data;
}

export async function createBatchOperation(
  type: BatchOperation['type'],
  records: Array<Record<string, unknown>>
): Promise<BatchOperation> {
  const { data } = await backendApi.post<BatchOperation>('/enrollments/batch-operations', {
    type,
    records,
  });
  return data;
}

export async function cancelBatchOperation(operationId: string): Promise<void> {
  await backendApi.post(`/enrollments/batch-operations/${operationId}/cancel`);
}
