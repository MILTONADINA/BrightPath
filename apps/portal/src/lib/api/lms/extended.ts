/**
 * LMS API - Extended Materials, Learning Progress & Class Enrollments
 */

import { backendApi } from '../backendApi';
import { fetchAllNumberedRows } from '../pagination';
import { fetchAllMaterialRows } from './material-pages';
import type { CourseMaterial } from './materials';

// ============================================================================
// COURSE MATERIALS EXTENDED
// ============================================================================

export interface CourseMaterialWithDetails extends CourseMaterial {
  courses?: { name: string; code: string } | null;
  classes?: { name: string } | null;
  profiles?: { full_name: string } | null;
  category?: CourseMaterial['material_type'];
  download_count?: number;
}

export async function fetchCourseMaterialsWithDetails(_tenantId?: string): Promise<CourseMaterialWithDetails[]> {
  const data = await fetchAllMaterialRows<CourseMaterialWithDetails>(
    '/lms/materials/detailed',
    {},
    'Course materials'
  );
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

export async function updateCourseMaterialPublishStatus(materialId: string, isPublished: boolean): Promise<CourseMaterial> {
  const { data } = await backendApi.patch<CourseMaterial>(`/lms/materials/${materialId}`, { isPublished }); return data;
}

export async function deleteCourseMaterialWithStorage(materialId: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${materialId}`, { params: { deleteStorage: true } });
}

/**
 * Returns a short-lived signed URL for the material's server-stored file. The
 * storage key is chosen by NestJS from the material record; the client never
 * sends a storage path. `_filePath` is accepted only so existing callers still
 * compile and is deliberately ignored (the backend rejects a `filePath` query).
 */
export async function downloadCourseMaterial(materialId: string, _filePath?: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(`/lms/materials/${materialId}/download`);
  return data.url;
}

// ============================================================================
// CLASS ENROLLMENTS FOR REPORTS
// ============================================================================

export interface ClassEnrollmentForReport {
  student_id: string; student_name: string; student_number: string;
  class_id: string; class_name: string; enrollment_date: string;
  status: 'active' | 'withdrawn' | 'completed';
}

interface DetailedEnrollmentRow {
  id: string;
  enrollment_date?: string | null;
  status?: string | null;
  students?: {
    id: string;
    first_name?: string | null;
    last_name?: string | null;
    admission_number?: string | null;
    profiles?: { full_name?: string | null } | null;
  } | null;
  class_sections?: { id: string; name?: string | null } | null;
}

const REPORT_STATUSES = new Set<ClassEnrollmentForReport['status']>([
  'active',
  'withdrawn',
  'completed',
]);

function normaliseReportStatus(status?: string | null): ClassEnrollmentForReport['status'] {
  const s = (status ?? '').toLowerCase();
  if (REPORT_STATUSES.has(s as ClassEnrollmentForReport['status'])) {
    return s as ClassEnrollmentForReport['status'];
  }
  // The backend stores the active state as 'enrolled'; surface it as 'active'.
  return s === 'enrolled' ? 'active' : 'active';
}

export async function fetchClassEnrollmentsForReports(classId: string): Promise<ClassEnrollmentForReport[]> {
  const enrollments = await fetchAllNumberedRows<DetailedEnrollmentRow>((page) =>
    backendApi.get<DetailedEnrollmentRow[]>('/enrollments', {
      params: { classSectionId: classId, status: 'enrolled', page, limit: 100 },
    }),
  );
  return enrollments.map((row) => {
    const student = row.students;
    const fullName =
      student?.profiles?.full_name ||
      [student?.first_name, student?.last_name].filter(Boolean).join(' ').trim() ||
      student?.id ||
      '';
    return {
      student_id: student?.id ?? '',
      student_name: fullName,
      student_number: student?.admission_number ?? '',
      class_id: row.class_sections?.id ?? classId,
      class_name: row.class_sections?.name ?? '',
      enrollment_date: row.enrollment_date ?? '',
      status: normaliseReportStatus(row.status),
    };
  });
}
