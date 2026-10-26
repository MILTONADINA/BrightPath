/**
 * LMS API - Course Materials, Assignments & Submissions
 */

import { backendApi } from '../backendApi';
import { fetchCompleteAssignments } from '../assignments/pages';
import { fetchAllMaterialPages } from './material-pages';

// ============================================================================
// TYPES
// ============================================================================

/** Mirrors the canonical CreateCourseMaterialDto/OpenAPI enum. */
export const COURSE_MATERIAL_TYPES = [
  'document', 'video', 'audio', 'link', 'image', 'other',
] as const;
export type CourseMaterialType = (typeof COURSE_MATERIAL_TYPES)[number];

export interface CourseMaterial {
  id: string; tenant_id: string; organization_id: string; course_id?: string | null;
  subject_id?: string | null; class_id?: string | null; title: string;
  description?: string | null; material_type: CourseMaterialType;
  /** Always null from the backend: the stored key never leaves it (INV-STORAGE-006). */
  file_url?: string | null; external_url?: string | null; file_size_bytes?: number | null;
  /** A stored file exists — fetch a capability via downloadCourseMaterial(id). */
  has_file?: boolean;
  duration_seconds?: number | null; uploaded_by: string;
  visibility: 'public' | 'students_only' | 'draft'; display_order?: number | null;
  created_at: string; updated_at: string;
}

/**
 * What the backend accepts when a material is created. The server owns
 * `file_url` (never the stored key) and `has_file`; sending either is a 400
 * under forbidNonWhitelisted, so the client type cannot carry them.
 */
export type CourseMaterialInput = Omit<CourseMaterial, 'id' | 'tenant_id' | 'organization_id' | 'uploaded_by' | 'created_at' | 'updated_at' | 'file_url' | 'has_file'> & {
  /** INV-STORAGE-006: the caller's own confirmed upload, by opaque id — never a path or URL. */
  file_id?: string;
};

export interface LMSAssignment {
  id: string; tenant_id: string; course_id?: string | null; course_offering_id?: string | null;
  subject_id?: string | null; class_id?: string | null; title: string; description: string;
  instructions?: string | null; max_score: number; due_date?: string | null;
  allow_late_submission: boolean; late_penalty_percent?: number | null;
  created_by: string; is_published: boolean; created_at: string; updated_at: string;
}

export interface AssignmentSubmission {
  id: string; tenant_id: string; assignment_id: string; student_id: string;
  submission_text?: string | null; file_urls?: string[] | null; submitted_at?: string | null;
  status: 'draft' | 'submitted' | 'graded' | 'returned'; score?: number | null;
  feedback?: string | null; graded_by?: string | null; graded_at?: string | null;
  created_at: string; updated_at: string;
}

export interface DiscussionForum {
  id: string; tenant_id: string; course_id?: string | null; subject_id?: string | null;
  class_id?: string | null; title: string; description?: string | null;
  created_by: string; is_locked: boolean; created_at: string; updated_at: string;
}

export interface ForumPost {
  id: string; tenant_id: string; forum_id: string; parent_post_id?: string | null;
  author_id: string; content: string; attachments?: Record<string, unknown>;
  is_pinned: boolean; created_at: string; updated_at: string;
}

// ============================================================================
// COURSE MATERIALS
// ============================================================================

export async function uploadCourseMaterial(input: CourseMaterialInput, _userId?: string): Promise<CourseMaterial> {
  const { data } = await backendApi.post<CourseMaterial>('/lms/materials', input); return data;
}

export async function fetchCourseMaterials(params: { courseId?: string; subjectId?: string; classId?: string }): Promise<CourseMaterial[]> {
  // The endpoint caps a page at 100 rows with no truncation signal: walk every page.
  return fetchAllMaterialPages<CourseMaterial>('/lms/materials', params);
}

export async function updateCourseMaterial(id: string, input: Partial<CourseMaterial>): Promise<CourseMaterial> {
  const { data } = await backendApi.patch<CourseMaterial>(`/lms/materials/${id}`, input); return data;
}

export async function deleteCourseMaterial(id: string): Promise<void> { await backendApi.delete(`/lms/materials/${id}`); }

// ============================================================================
// ASSIGNMENTS
// ============================================================================

export async function createLMSAssignment(input: Omit<LMSAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>, _userId?: string): Promise<LMSAssignment> {
  const { data } = await backendApi.post<LMSAssignment>('/lms/assignments', input); return data;
}

export async function fetchLMSAssignments(params: { courseId?: string; classId?: string; isPublished?: boolean }): Promise<LMSAssignment[]> {
  return fetchCompleteAssignments<LMSAssignment>({
    courseId: params.courseId,
    classId: params.classId,
    status: params.isPublished === undefined ? undefined : params.isPublished ? 'published' : 'draft',
  });
}

export async function fetchLMSAssignmentById(id: string): Promise<LMSAssignment | null> {
  const { data } = await backendApi.get<LMSAssignment | null>(`/assignments/${id}`); return data;
}

export async function updateLMSAssignment(id: string, input: Partial<LMSAssignment>): Promise<LMSAssignment> {
  const { data } = await backendApi.patch<LMSAssignment>(`/lms/assignments/${id}`, input); return data;
}

export async function deleteLMSAssignment(id: string): Promise<void> { await backendApi.delete(`/assignments/${id}`); }

// ============================================================================
// SUBMISSIONS
// ============================================================================

export async function submitAssignment(assignmentId: string, _studentId: string, input: { submission_text?: string; file_urls?: string[] }): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(`/lms/assignments/${assignmentId}/submit`, input); return data;
}

export async function gradeAssignmentSubmission(submissionId: string, _userId: string, input: { score: number; feedback?: string }): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(`/assignments/submissions/${submissionId}/grade`, input); return data;
}

export async function fetchAssignmentSubmissions(assignmentId: string): Promise<AssignmentSubmission[]> {
  const { data } = await backendApi.get<AssignmentSubmission[]>(`/assignments/${assignmentId}/submissions`); return data;
}

export async function fetchMySubmission(assignmentId: string): Promise<AssignmentSubmission | null> {
  const { data } = await backendApi.get<AssignmentSubmission | null>(`/lms/assignments/${assignmentId}/my-submission`); return data;
}

// ============================================================================
// DISCUSSION FORUMS
// ============================================================================

export async function createDiscussionForum(input: Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>, _userId?: string): Promise<DiscussionForum> {
  const { data } = await backendApi.post<DiscussionForum>('/lms/forums', input); return data;
}

export async function fetchDiscussionForums(params: { courseId?: string; classId?: string }): Promise<DiscussionForum[]> {
  // LMS discussion forums are a documented product deferral — degrade to [].
  return backendApi.get<DiscussionForum[]>('/lms/forums', { params }).then((r) => r.data ?? []).catch(() => []);
}

export async function createForumPost(forumId: string, _userId: string, input: { content: string; parent_post_id?: string; attachments?: Record<string, unknown> }): Promise<ForumPost> {
  const { data } = await backendApi.post<ForumPost>(`/lms/forums/${forumId}/posts`, input); return data;
}

export async function fetchForumPosts(forumId: string): Promise<ForumPost[]> {
  // Deferred with the forums feature — degrade to [].
  return backendApi.get<ForumPost[]>(`/lms/forums/${forumId}/posts`).then((r) => r.data ?? []).catch(() => []);
}
