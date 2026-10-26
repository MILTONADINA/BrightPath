/**
 * Teacher API — Course Materials (extended)
 *
 * Extracted from classes-and-materials.ts (Q-10 portal 300-line limit).
 * Re-exported via the teacher barrel so `@/lib/api/teacher` imports are stable.
 */

import { backendApi } from '../backendApi';
import { fetchAllMaterialPages } from '../lms/material-pages';
import {
  attachWhenReady,
  uploadCourseMaterial as uploadCourseMaterialFile,
} from '@/lib/services/storageService';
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
  // The endpoint pages at most 100 rows with no truncation signal: walk every page.
  return fetchAllMaterialPages<TeacherMaterialItem>('/teacher/materials/with-courses');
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
 * R85: the previous POST /teacher/materials/upload had NO backend route (404).
 * Repointed onto the proven storageService presigned-URL flow + POST
 * /course-materials (the only served material-create route, bound to
 * CreateCourseMaterialDto), matching UploadMaterialDialog / useCourseMaterials.
 * tenant_id + uploaded_by are derived from the JWT server-side and are NOT sent
 * (not whitelisted → forbidNonWhitelisted 400).
 */
export async function uploadCourseMaterial(params: UploadMaterialParams): Promise<UploadMaterialResult> {
  const { file, metadata } = params;
  const { fileId } = await uploadCourseMaterialFile('', file);

  // INV-STORAGE-006: bind the opaque file id (FILE.NOT_READY is retried).
  const { data } = await attachWhenReady(() =>
    backendApi.post<UploadMaterialResult>('/course-materials', {
      title: metadata.title,
      description: metadata.description || undefined,
      course_id: metadata.course_id || undefined,
      class_id: metadata.class_id || undefined,
      category: metadata.category,
      file_name: file.name,
      file_id: fileId,
      file_type: file.type,
      file_size: file.size,
      is_published: metadata.is_published,
    }),
  );
  return data;
}
