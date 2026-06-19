/**
 * Enrollments API - Core Types, Fetch & Mutation Functions
 */

import { backendApi } from '../backendApi';

// ============================================
// Types
// ============================================

export interface Enrollment {
  id: string; tenant_id: string; student_id: string; class_section_id: string;
  grade_level_id: string; academic_year_id: string; term_id?: string; enrollment_date: string;
  status: 'pending' | 'active' | 'completed' | 'withdrawn' | 'transferred' | 'enrolled';
  withdrawal_date?: string; withdrawal_reason?: string; created_at: string; updated_at: string;
  students?: { id: string; first_name: string; last_name: string; admission_number: string };
  class_sections?: { id: string; name: string; grade_level?: { id: string; name: string } };
}

export interface EnrollmentFormData {
  student_id: string; class_section_id: string; grade_level_id: string;
  academic_year_id: string; term_id?: string; enrollment_date?: string;
}

// ============================================
// Fetch Functions
// ============================================

export async function fetchEnrollments(filters?: { classSectionId?: string; academicYearId?: string; status?: Enrollment['status'] }): Promise<Enrollment[]> {
  // GET /enrollments paginates: enrollments-lists.service returns { data, meta }.
  // The interceptor unwraps only the outer envelope, so unwrap the inner array
  // here — consumers iterate the result as Enrollment[].
  const { data } = await backendApi.get('/enrollments', { params: filters });
  return Array.isArray(data) ? data : ((data as { data?: Enrollment[] })?.data ?? []);
}

export async function fetchEnrollmentsByStudent(studentId: string): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/student/${studentId}`); return data;
}

export async function fetchClassEnrollments(classSectionId: string, status: Enrollment['status'] = 'active'): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/class/${classSectionId}`, { params: { status } }); return data;
}

export async function fetchStudentEnrollmentsWithDetails(studentId: string, _tenantId?: string): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/student/${studentId}/detailed`); return data;
}

export async function fetchClassEnrollmentsWithDetails(classSectionId: string, _tenantId: string, status: Enrollment['status'] = 'enrolled'): Promise<Enrollment[]> {
  const { data } = await backendApi.get<Enrollment[]>(`/enrollments/class/${classSectionId}/detailed`, { params: { status } }); return data;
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

export async function withdrawEnrollment(id: string, reason: string): Promise<void> { await backendApi.post(`/enrollments/${id}/withdraw`, { reason }); }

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

export async function bulkEnrollWithAuth(studentIds: string[], classSectionId: string, academicYearId: string): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<{ success: number; failed: number }>('/enrollments/bulk-enroll', { studentIds, classSectionId, academicYearId }); return data;
}

export async function bulkPromoteWithAuth(enrollmentIds: string[], newClassSectionId: string, newAcademicYearId: string): Promise<{ success: number; failed: number }> {
  const { data } = await backendApi.post<{ success: number; failed: number }>('/enrollments/bulk-promote', { enrollmentIds, newClassSectionId, newAcademicYearId }); return data;
}
