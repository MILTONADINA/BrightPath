/**
 * LMS (Learning Management System) API Service
 *
 * Handles course materials, assignments, submissions, and discussions.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface CourseMaterial {
  id: string;
  tenant_id: string;
  organization_id: string;
  course_id?: string | null;
  subject_id?: string | null;
  class_id?: string | null;
  title: string;
  description?: string | null;
  material_type: 'document' | 'video' | 'audio' | 'link' | 'image' | 'other';
  file_url?: string | null;
  external_url?: string | null;
  file_size_bytes?: number | null;
  duration_seconds?: number | null;
  uploaded_by: string;
  visibility: 'public' | 'students_only' | 'draft';
  display_order?: number | null;
  created_at: string;
  updated_at: string;
}

export interface LMSAssignment {
  id: string;
  tenant_id: string;
  course_id?: string | null;
  course_offering_id?: string | null;
  subject_id?: string | null;
  class_id?: string | null;
  title: string;
  description: string;
  instructions?: string | null;
  max_score: number;
  due_date?: string | null;
  allow_late_submission: boolean;
  late_penalty_percent?: number | null;
  created_by: string;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export interface AssignmentSubmission {
  id: string;
  tenant_id: string;
  assignment_id: string;
  student_id: string;
  submission_text?: string | null;
  file_urls?: string[] | null;
  submitted_at?: string | null;
  status: 'draft' | 'submitted' | 'graded' | 'returned';
  score?: number | null;
  feedback?: string | null;
  graded_by?: string | null;
  graded_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DiscussionForum {
  id: string;
  tenant_id: string;
  course_id?: string | null;
  subject_id?: string | null;
  class_id?: string | null;
  title: string;
  description?: string | null;
  created_by: string;
  is_locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface ForumPost {
  id: string;
  tenant_id: string;
  forum_id: string;
  parent_post_id?: string | null;
  author_id: string;
  content: string;
  attachments?: Record<string, unknown>;
  is_pinned: boolean;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// COURSE MATERIALS
// ============================================================================

/**
 * Upload course material
 */
export async function uploadCourseMaterial(
  input: Omit<CourseMaterial, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
  _userId?: string
): Promise<CourseMaterial> {
  const { data } = await backendApi.post<CourseMaterial>('/lms/materials', input);
  return data;
}

/**
 * Fetch course materials
 */
export async function fetchCourseMaterials(params: {
  courseId?: string;
  subjectId?: string;
  classId?: string;
}): Promise<CourseMaterial[]> {
  const { data } = await backendApi.get<CourseMaterial[]>('/lms/materials', { params });
  return data;
}

/**
 * Update course material
 */
export async function updateCourseMaterial(
  id: string,
  input: Partial<CourseMaterial>
): Promise<CourseMaterial> {
  const { data } = await backendApi.patch<CourseMaterial>(`/lms/materials/${id}`, input);
  return data;
}

/**
 * Delete course material
 */
export async function deleteCourseMaterial(id: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${id}`);
}

// ============================================================================
// ASSIGNMENTS
// ============================================================================

/**
 * Create assignment
 */
export async function createLMSAssignment(
  input: Omit<LMSAssignment, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
  _userId?: string
): Promise<LMSAssignment> {
  const { data } = await backendApi.post<LMSAssignment>('/lms/assignments', input);
  return data;
}

/**
 * Fetch assignments
 */
export async function fetchLMSAssignments(params: {
  courseId?: string;
  classId?: string;
  isPublished?: boolean;
}): Promise<LMSAssignment[]> {
  const { data } = await backendApi.get<LMSAssignment[]>('/lms/assignments', { params });
  return data;
}

/**
 * Fetch assignment by ID
 */
export async function fetchLMSAssignmentById(id: string): Promise<LMSAssignment | null> {
  const { data } = await backendApi.get<LMSAssignment | null>(`/lms/assignments/${id}`);
  return data;
}

/**
 * Update assignment
 */
export async function updateLMSAssignment(
  id: string,
  input: Partial<LMSAssignment>
): Promise<LMSAssignment> {
  const { data } = await backendApi.patch<LMSAssignment>(`/lms/assignments/${id}`, input);
  return data;
}

/**
 * Delete assignment
 */
export async function deleteLMSAssignment(id: string): Promise<void> {
  await backendApi.delete(`/lms/assignments/${id}`);
}

// ============================================================================
// SUBMISSIONS
// ============================================================================

/**
 * Submit assignment
 */
export async function submitAssignment(
  assignmentId: string,
  _studentId: string,
  input: {
    submission_text?: string;
    file_urls?: string[];
  }
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(
    `/lms/assignments/${assignmentId}/submit`,
    input
  );
  return data;
}

/**
 * Grade assignment submission
 */
export async function gradeAssignmentSubmission(
  submissionId: string,
  _userId: string,
  input: {
    score: number;
    feedback?: string;
  }
): Promise<AssignmentSubmission> {
  const { data } = await backendApi.post<AssignmentSubmission>(
    `/lms/submissions/${submissionId}/grade`,
    input
  );
  return data;
}

/**
 * Fetch student submissions for an assignment
 */
export async function fetchAssignmentSubmissions(
  assignmentId: string
): Promise<AssignmentSubmission[]> {
  const { data } = await backendApi.get<AssignmentSubmission[]>(
    `/lms/assignments/${assignmentId}/submissions`
  );
  return data;
}

/**
 * Fetch student's own submission
 */
export async function fetchMySubmission(
  assignmentId: string
): Promise<AssignmentSubmission | null> {
  const { data } = await backendApi.get<AssignmentSubmission | null>(
    `/lms/assignments/${assignmentId}/my-submission`
  );
  return data;
}

// ============================================================================
// DISCUSSION FORUMS
// ============================================================================

/**
 * Create discussion forum
 */
export async function createDiscussionForum(
  input: Omit<DiscussionForum, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>,
  _userId?: string
): Promise<DiscussionForum> {
  const { data } = await backendApi.post<DiscussionForum>('/lms/forums', input);
  return data;
}

/**
 * Fetch discussion forums
 */
export async function fetchDiscussionForums(params: {
  courseId?: string;
  classId?: string;
}): Promise<DiscussionForum[]> {
  const { data } = await backendApi.get<DiscussionForum[]>('/lms/forums', { params });
  return data;
}

/**
 * Create forum post
 */
export async function createForumPost(
  forumId: string,
  _userId: string,
  input: {
    content: string;
    parent_post_id?: string;
    attachments?: Record<string, unknown>;
  }
): Promise<ForumPost> {
  const { data } = await backendApi.post<ForumPost>(`/lms/forums/${forumId}/posts`, input);
  return data;
}

/**
 * Fetch forum posts
 */
export async function fetchForumPosts(forumId: string): Promise<ForumPost[]> {
  const { data } = await backendApi.get<ForumPost[]>(`/lms/forums/${forumId}/posts`);
  return data;
}

// ============================================================================
// COURSE MATERIALS EXTENDED
// ============================================================================

export interface CourseMaterialWithDetails extends CourseMaterial {
  courses?: { name: string; code: string } | null;
  classes?: { name: string } | null;
  profiles?: { full_name: string } | null;
  // Additional properties mock or from join
  category?: 'notes' | 'assignment' | 'past_paper' | 'reference' | 'other';
  download_count?: number;
}
export async function fetchCourseMaterialsWithDetails(
  _tenantId?: string
): Promise<CourseMaterialWithDetails[]> {
  const { data } = await backendApi.get<CourseMaterialWithDetails[]>('/lms/materials/detailed');
  // Mock missing fields for now if API doesn't return them
  return data.map(m => ({
    ...m,
    category: (m.material_type as CourseMaterialWithDetails['category']) || 'other', 
    download_count: 0
  }));
}

export async function uploadCourseMaterialFile(
  _tenantId: string,
  file: File
): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await backendApi.post<{ url: string }>('/lms/materials/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data.url;
}

// ============================================================================
// LEARNING PROGRESS
// ============================================================================

export interface LearningProgress {
  id: string;
  student_id: string;
  material_id?: string;
  assignment_id?: string;
  completed: boolean;
  progress_percent: number;
  time_spent_seconds: number;
  last_accessed_at: string;
}

export async function trackMaterialProgress(
  materialId: string,
  progress: number
): Promise<void> {
  await backendApi.post(`/lms/materials/${materialId}/progress`, { progress });
}

export async function fetchLearningProgress(
  studentId: string,
  courseId?: string
): Promise<LearningProgress[]> {
  const { data } = await backendApi.get<LearningProgress[]>(
    `/lms/progress/student/${studentId}`,
    { params: { courseId } }
  );
  return data;
}

// ============================================================================
// COURSE MATERIAL MANAGEMENT
// ============================================================================

export interface CourseMaterialRecordInput {
  title: string;
  description?: string;
  material_type: CourseMaterial['material_type'];
  file_url?: string;
  external_url?: string;
  course_id?: string;
  subject_id?: string;
  class_id?: string;
  visibility?: CourseMaterial['visibility'];
}

export async function createCourseMaterialRecord(
  input: CourseMaterialRecordInput
): Promise<CourseMaterial> {
  const { data } = await backendApi.post<CourseMaterial>('/lms/materials', input);
  return data;
}

export async function removeCourseMaterialFile(materialId: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${materialId}/file`);
}

export async function updateCourseMaterialPublishStatus(
  materialId: string,
  visibility: CourseMaterial['visibility']
): Promise<CourseMaterial> {
  const { data } = await backendApi.patch<CourseMaterial>(`/lms/materials/${materialId}`, { visibility });
  return data;
}

export async function deleteCourseMaterialWithStorage(materialId: string): Promise<void> {
  await backendApi.delete(`/lms/materials/${materialId}`, { params: { deleteStorage: true } });
}

export async function downloadCourseMaterial(materialId: string): Promise<string> {
  const { data } = await backendApi.get<{ url: string }>(`/lms/materials/${materialId}/download`);
  return data.url;
}

// ============================================================================
// CLASS ENROLLMENTS FOR REPORTS
// ============================================================================

export interface ClassEnrollmentForReport {
  student_id: string;
  student_name: string;
  student_number: string;
  class_id: string;
  class_name: string;
  enrollment_date: string;
  status: 'active' | 'withdrawn' | 'completed';
}

export async function fetchClassEnrollmentsForReports(
  classId: string
): Promise<ClassEnrollmentForReport[]> {
  const { data } = await backendApi.get<ClassEnrollmentForReport[]>(
    `/lms/classes/${classId}/enrollments/report`
  );
  return data;
}
