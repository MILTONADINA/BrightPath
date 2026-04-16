/**
 * LMS API - Extended Materials, Learning Progress & Class Enrollments
 */

import { backendApi } from '../backendApi';
import type { CourseMaterial } from './materials';

// ============================================================================
// COURSE MATERIALS EXTENDED
// ============================================================================

export interface CourseMaterialWithDetails extends CourseMaterial {
  courses?: { name: string; code: string } | null;
  classes?: { name: string } | null;
  profiles?: { full_name: string } | null;
  category?: 'notes' | 'assignment' | 'past_paper' | 'reference' | 'other';
  download_count?: number;
}

export async function fetchCourseMaterialsWithDetails(_tenantId?: string): Promise<CourseMaterialWithDetails[]> {
  const { data } = await backendApi.get<CourseMaterialWithDetails[]>('/lms/materials/detailed');
  return data.map(m => ({ ...m, category: (m.material_type as CourseMaterialWithDetails['category']) || 'other', download_count: 0 }));
}

export async function uploadCourseMaterialFile(_tenantId: string, file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<{ url: string }>('/lms/materials/upload', formData, { headers: { 'Content-Type': 'multipart/form-data' } });
  return data.url;
}

// ============================================================================
// LEARNING PROGRESS
// ============================================================================

export interface LearningProgress {
  id: string; student_id: string; material_id?: string; assignment_id?: string;
  completed: boolean; progress_percent: number; time_spent_seconds: number; last_accessed_at: string;
}

export async function trackMaterialProgress(materialId: string, progress: number): Promise<void> {
  await backendApi.post(`/lms/materials/${materialId}/progress`, { progress });
}

export async function fetchLearningProgress(studentId: string, courseId?: string): Promise<LearningProgress[]> {
  const { data } = await backendApi.get<LearningProgress[]>(`/lms/progress/student/${studentId}`, { params: { courseId } });
  return data;
}

// ============================================================================
// COURSE MATERIAL MANAGEMENT
// ============================================================================

export interface CourseMaterialRecordInput {
  title: string; description?: string; material_type: CourseMaterial['material_type'];
  file_url?: string; external_url?: string; course_id?: string; subject_id?: string;
  class_id?: string; visibility?: CourseMaterial['visibility'];
}

export async function createCourseMaterialRecord(input: CourseMaterialRecordInput): Promise<CourseMaterial> {
  const { data } = await backendApi.post<CourseMaterial>('/lms/materials', input); return data;
}

export async function removeCourseMaterialFile(materialId: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${materialId}/file`);
}

export async function updateCourseMaterialPublishStatus(materialId: string, visibility: CourseMaterial['visibility']): Promise<CourseMaterial> {
  const { data } = await backendApi.patch<CourseMaterial>(`/lms/materials/${materialId}`, { visibility }); return data;
}

export async function deleteCourseMaterialWithStorage(materialId: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${materialId}`, { params: { deleteStorage: true } });
}

export async function downloadCourseMaterial(materialId: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(`/lms/materials/${materialId}/download`); return data.url;
}

// ============================================================================
// CLASS ENROLLMENTS FOR REPORTS
// ============================================================================

export interface ClassEnrollmentForReport {
  student_id: string; student_name: string; student_number: string;
  class_id: string; class_name: string; enrollment_date: string;
  status: 'active' | 'withdrawn' | 'completed';
}

export async function fetchClassEnrollmentsForReports(classId: string): Promise<ClassEnrollmentForReport[]> {
  const { data } = await backendApi.get<ClassEnrollmentForReport[]>(`/lms/classes/${classId}/enrollments/report`);
  return data;
}
