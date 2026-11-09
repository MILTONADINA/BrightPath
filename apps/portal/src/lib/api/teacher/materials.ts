/**
 * Teacher API — Course Materials (extended)
 *
 * Extracted from classes-and-materials.ts (Q-10 portal 300-line limit).
 * Re-exported via the teacher barrel so `@/lib/api/teacher` imports are stable.
 */

import { backendApi } from '../backendApi';
import { buildCourseMaterialFormData } from '../course-material-form';
import type { TeacherMaterial } from './core';

export interface TeacherCourse {
  id: string;
  name: string;
  subject_id: string;
}

export interface TeacherMaterialItem extends TeacherMaterial {
  course_id?: string;
  course_name?: string;
}

export async function fetchTeacherSubjectsFromTimetable(_userId: string, _tenantId: string): Promise<TeacherCourse[]> {
  const { data } = await backendApi.get<TeacherCourse[]>('/teacher/subjects');
  return data;
}

export async function fetchTeacherMaterialsWithCourses(_userId: string, _tenantId: string): Promise<TeacherMaterialItem[]> {
  const { data } = await backendApi.get<TeacherMaterialItem[]>('/teacher/materials/with-courses');
  return data;
}

export interface DeleteMaterialParams {
  materialId: string;
  tenantId?: string;
}

/**
 * Metadata the upload dialogs (Materials.tsx, CourseMaterials.tsx) collect.
 * Only the DTO-whitelisted subset is forwarded to POST /course-materials —
 * term_id / published_at / uploaded_by are NOT whitelisted by
 * CreateCourseMaterialDto (forbidNonWhitelisted would 400), so they are
 * accepted here for call-site compatibility but dropped before the POST.
 */
export interface UploadMaterialMetadata {
  title: string;
  description?: string | null;
  category: string;
  course_id?: string | null;
  class_id?: string | null;
  is_published?: boolean;
  term_id?: string | null;
  published_at?: string | null;
  uploaded_by?: string | null;
}

export interface UploadMaterialParams {
  file: File;
  metadata: UploadMaterialMetadata;
}

export interface UploadMaterialResult {
  id: string;
}

export async function deleteCourseMaterial(params: DeleteMaterialParams): Promise<void> {
  await backendApi.delete(`/course-materials/${params.materialId}`);
}

/**
 * Upload a teacher course material.
 *
 * The file is sent as the multipart `file` part of POST /course-materials
 * (INV-STORAGE-003): the server stores the bytes and mints the Storage key.
 * tenant_id + uploaded_by are derived from the JWT server-side and are NOT sent.
 * Only the metadata fields the backend whitelists are forwarded.
 */
export async function uploadCourseMaterial(params: UploadMaterialParams): Promise<UploadMaterialResult> {
  const { file, metadata } = params;
  const formData = buildCourseMaterialFormData(file, {
    title: metadata.title,
    description: metadata.description,
    category: metadata.category,
    course_id: metadata.course_id,
    class_id: metadata.class_id,
    is_published: metadata.is_published,
  });

  const { data } = await backendApi.post<UploadMaterialResult>('/course-materials', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
