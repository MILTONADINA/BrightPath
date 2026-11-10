/**
 * Enrollments API - Core Types, Fetch & Mutation Functions
 */

import { backendApi } from '../backendApi';
import { fetchAllNumberedRows, fetchAllWindowedRows } from '../pagination';
import {
  summarizeBulkOutcomes,
  type BulkOperationResult,
} from '../bulk-operation-outcomes';

// ============================================
// Types
// ============================================

export interface EnrollmentStudentRef {
  id: string; first_name: string; last_name: string; admission_number: string;
  profiles?: { full_name?: string } | null;
}

export interface Enrollment {
  id: string; tenant_id: string; student_id: string; class_section_id: string;
  grade_level_id: string; academic_year_id: string; term_id?: string; enrollment_date: string;
  status: 'pending' | 'active' | 'completed' | 'withdrawn' | 'transferred' | 'enrolled';
  withdrawal_date?: string; withdrawal_reason?: string; created_at: string; updated_at: string;
  students?: EnrollmentStudentRef;
  class_sections?: { id: string; name: string; grade_level?: { id: string; name: string } };
}

export interface EnrollmentFormData {
  student_id: string; class_section_id: string; grade_level_id: string;
  academic_year_id: string; term_id?: string; enrollment_date?: string;
}

export interface EnrollmentFilters {
  classSectionId?: string;
  academicYearId?: string;
  status?: Enrollment['status'];
  page?: number;
  limit?: number;
}

export interface EnrollmentPage {
  data: Enrollment[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
}

// ============================================
// Fetch Functions
// ============================================

/** Server page size for roster walks. The backend clamps `limit` to 100. */
const ROSTER_PAGE_SIZE = 100;

export async function fetchEnrollmentPage(filters?: EnrollmentFilters): Promise<EnrollmentPage> {
  // GET /enrollments paginates: enrollments-lists.service returns { data, meta }.
  // Preserve its metadata for manager screens that need server-side paging.
  const { data } = await backendApi.get<EnrollmentPage | Enrollment[]>('/enrollments', { params: filters });
  if (!Array.isArray(data)) return data;

  const page = filters?.page ?? 1;
  const limit = filters?.limit ?? 25;
  return { data, meta: { total: data.length, page, limit, hasMore: false } };
}

export async function fetchEnrollments(filters?: EnrollmentFilters): Promise<Enrollment[]> {
  return (await fetchEnrollmentPage(filters)).data;
}

/**
 * Every enrollment in the caller's tenant, paged to exhaustion.
 *
 * GET /enrollments defaults to `limit: 25`, so a caller that counts the rows it
 * got back reports a page size as a measurement — the enrollments dashboard
 * printed "Total Enrollments 25" (and Active/Completed/Withdrawn split out of
 * the same 25) for a tenant holding thousands. Counts shown to a user must come
 * from the tenant's whole set.
 */
export async function fetchAllTenantEnrollments(
  filters?: Omit<EnrollmentFilters, 'page' | 'limit'>,
): Promise<Enrollment[]> {
  return fetchAllNumberedRows<Enrollment>((page) =>
    backendApi.get<{ data: Enrollment[]; meta: { total: number; page: number; limit: number; hasMore: boolean } }>(
      '/enrollments',
      { params: { ...filters, page, limit: ROSTER_PAGE_SIZE } },
    ),
  );
}

export async function fetchEnrollmentsByStudent(studentId: string): Promise<Enrollment[]> {
  return fetchAllWindowedRows<Enrollment>((page, limit) =>
    backendApi.get<Enrollment[]>(`/enrollments/student/${studentId}`, { params: { page, limit } }),
  );
}

export async function fetchClassEnrollments(classSectionId: string, status: Enrollment['status'] = 'active'): Promise<Enrollment[]> {
  return fetchAllWindowedRows<Enrollment>((page, limit) =>
    backendApi.get<Enrollment[]>(`/enrollments/class/${classSectionId}`, { params: { status, page, limit } }),
  );
}

export async function fetchStudentEnrollmentsWithDetails(studentId: string, _tenantId?: string): Promise<Enrollment[]> {
  return fetchAllWindowedRows<Enrollment>((page, limit) =>
    backendApi.get<Enrollment[]>(`/enrollments/student/${studentId}/detailed`, { params: { page, limit } }),
  );
}

/**
 * The full class roster, paged to exhaustion.
 *
 * GET /enrollments/class/:id/detailed is now page-windowed too (it answers
 * `page`/`limit`, at most 100 rows per page), but a caller that read only its
 * first page silently lost every longer-enrolled student of a 120-student
 * section. The attendance register, the bulk grade sheet and the report-card
 * generator are all seeded from this array, so those students were marked
 * neither present nor absent and got no grade row, with no error and no
 * warning, while the same class in the Flutter app showed everyone.
 *
 * GET /enrollments is the paginating sibling of that handler: same tenant scope,
 * same `status: 'enrolled'` expansion (enrolled|active), skip/take paging and an
 * authoritative { total, page, limit, hasMore }. Walk it to the end instead.
 *
 * `fetchAllNumberedRows` THROWS when the server omits that metadata rather than
 * returning a short list — a roster of unknown completeness must surface as an
 * error, never as a plausible-looking register.
 */
export async function fetchClassRoster(classSectionId: string, status: Enrollment['status'] = 'enrolled'): Promise<Enrollment[]> {
  const rows = await fetchAllNumberedRows<Enrollment>((page) =>
    backendApi.get<{ data: Enrollment[]; meta: { total: number; page: number; limit: number; hasMore: boolean } }>(
      '/enrollments',
      { params: { classSectionId, status, page, limit: ROSTER_PAGE_SIZE } },
    ),
  );
  return rows.map(withStudentDisplayName);
}

/**
 * /enrollments selects first_name/last_name where /detailed also joined
 * profiles.full_name. Every roster consumer reads students.profiles.full_name,
 * so derive it rather than regress every name to "N/A".
 */
function withStudentDisplayName(enrollment: Enrollment): Enrollment {
  const student = enrollment.students;
  if (!student || student.profiles?.full_name) return enrollment;
  const full_name = [student.first_name, student.last_name].filter(Boolean).join(' ').trim();
  if (!full_name) return enrollment;
  return { ...enrollment, students: { ...student, profiles: { ...(student.profiles ?? {}), full_name } } };
}

export async function fetchClassEnrollmentsWithDetails(classSectionId: string, _tenantId: string, status: Enrollment['status'] = 'enrolled'): Promise<Enrollment[]> {
  return fetchClassRoster(classSectionId, status);
}

export async function fetchClassEnrollmentStats(classSectionId: string, _tenantId?: string): Promise<{ total: number; active: number; pending: number; withdrawn: number; capacity?: number }> {
  const { data } = await backendApi.get<{ total: number; active: number; pending: number; withdrawn: number; capacity?: number }>(`/enrollments/class/${classSectionId}/stats`); return data;
}

// ============================================
// Mutation Functions
// ============================================

export async function createEnrollment(data: EnrollmentFormData, _tenantId?: string): Promise<Enrollment> {
  const { data: enrollment } = await backendApi.post<Enrollment>('/enrollments', data); return enrollment;
}

export async function bulkEnroll(enrollments: EnrollmentFormData[], _tenantId?: string): Promise<Enrollment[]> {
  const { data } = await backendApi.post<Enrollment[]>('/enrollments/bulk', { enrollments }); return data;
}

/**
 * POST /enrollments/:id/withdraw. The effective day and the reason are required
 * (FR-009) and come from the admin's entry; the intent id (FR-003) is sent in
 * the body and bound to the Idempotency-Key header, so a retry replays the same
 * decision.
 */
export async function withdrawEnrollment(id: string, reason: string, effectiveDate: string, intentId: string): Promise<void> {
  await backendApi.post(
    `/enrollments/${id}/withdraw`,
    { reason, effective_date: effectiveDate, intent_id: intentId },
    { headers: { 'idempotency-key': intentId } },
  );
}

export async function transferEnrollment(id: string, newClassSectionId: string, newGradeLevelId?: string): Promise<Enrollment> {
  const { data } = await backendApi.post<Enrollment>(`/enrollments/${id}/transfer`, { newClassSectionId, newGradeLevelId }); return data;
}

export async function promoteEnrollments(fromClassSectionId: string, toClassSectionId: string, toGradeLevelId: string, academicYearId: string): Promise<{ promoted: number; failed: number }> {
  const { data } = await backendApi.post<{ promoted: number; failed: number }>('/enrollments/promote', { fromClassSectionId, toClassSectionId, toGradeLevelId, academicYearId }); return data;
}

export async function getEnrollmentStats(academicYearId?: string): Promise<{ total: number; active: number; withdrawn: number }> {
  const { data } = await backendApi.get<{ total: number; active: number; withdrawn: number }>('/enrollments/stats', { params: { academicYearId } }); return data;
}

// ============================================
// Bulk Operations with Auth
// ============================================

interface BulkEnrollStudentsResponse {
  enrolled: Array<{ id: string }>;
  failed: string[];
}

// POST /enrollments/bulk-students (BulkEnrollStudentsDto). gradeLevelId is
// REQUIRED by the DTO; the legacy /enrollments/bulk-enroll route is a 404.
// The endpoint returns an envelope: treating it as Enrollment[] reports zero
// successes after the transaction has already committed the enrollments.
export async function bulkEnrollWithAuth(studentIds: string[], classSectionId: string, gradeLevelId: string, academicYearId: string): Promise<BulkOperationResult> {
  const { data } = await backendApi.post<BulkEnrollStudentsResponse>('/enrollments/bulk-students', { studentIds, classSectionId, gradeLevelId, academicYearId });
  if (Array.isArray(data)) {
    throw new Error('Bulk enrollment response omitted per-student outcomes');
  }
  const failedIds = data.failed;
  return summarizeBulkOutcomes(
    studentIds,
    new Map(failedIds.map((id) => [id, 'Student was not enrolled'])),
  );
}

// POST /enrollments/batch-promote (BatchPromoteDto). toGradeLevelId is REQUIRED;
// the legacy /enrollments/bulk-promote route is a 404. The endpoint returns a
// bare array of per-item results ({ enrollmentId, success, ... }).
export async function bulkPromoteWithAuth(enrollmentIds: string[], toClassSectionId: string, toGradeLevelId: string, academicYearId: string): Promise<BulkOperationResult> {
  const { data } = await backendApi.post<Array<{ enrollmentId: string; success: boolean; error?: string }>>('/enrollments/batch-promote', { enrollmentIds, toClassSectionId, toGradeLevelId, academicYearId });
  const rows = Array.isArray(data) ? data : [];
  const byId = new Map(rows.map((row) => [row.enrollmentId, row]));
  const failures = new Map<string, string>();
  for (const id of enrollmentIds) {
    const row = byId.get(id);
    if (!row?.success) failures.set(id, row?.error || 'No outcome returned');
  }
  return summarizeBulkOutcomes(enrollmentIds, failures);
}
