/**
 * Subject Catalog Service - Backend-First Architecture
 * Phase 2.3: Institution-level subjects and option groups
 */

import { backendApi } from "@/lib/api/backendApi";

export interface SubjectCatalog {
  id: string;
  tenant_id: string;
  subject_code: string;
  name: string;
  department_id?: string;
  is_core: boolean;
  optional_group_id?: string;
  applicable_levels: string[];
  weighting: number;
  credits?: number;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface SubjectOptionGroup {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  min_selections: number;
  max_selections: number;
  applicable_levels: string[];
  created_at: string;
  updated_at: string;
}

export interface StudentSubjectEnrollment {
  id: string;
  student_id: string;
  subject_code: string;
  tenant_id: string;
  enrolled_at: string;
  withdrawn_at?: string;
  optional_group_id?: string;
  changed_by?: string;
  change_reason?: string;
  locked: boolean;
  created_at: string;
  updated_at: string;
}

export interface CreateSubjectData {
  subject_code: string;
  name: string;
  department_id?: string;
  is_core?: boolean;
  optional_group_id?: string;
  applicable_levels: string[];
  weighting?: number;
  credits?: number;
  description?: string;
}

export interface CreateOptionGroupData {
  name: string;
  description?: string;
  min_selections: number;
  max_selections: number;
  applicable_levels: string[];
}

/**
 * Get all subjects in catalog
 */
export async function getSubjectCatalog(): Promise<SubjectCatalog[]> {
  const { data } = await backendApi.get<SubjectCatalog[]>('/academic/subjects');
  return data || [];
}

/**
 * Get subjects for a specific class
 */
export async function getClassSubjects(
  classId: string,
  level: string
): Promise<SubjectCatalog[]> {
  const { data } = await backendApi.get<SubjectCatalog[]>(`/academic/classes/${classId}/subjects`, {
    params: { level }
  });
  return data || [];
}

/**
 * Create a subject in catalog
 */
export async function createSubject(
  subjectData: CreateSubjectData
): Promise<{ success: boolean; subject?: SubjectCatalog; error?: string }> {
  try {
    const { data } = await backendApi.post<SubjectCatalog>('/academic/subjects', subjectData);
    return { success: true, subject: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create subject error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Update a subject
 */
export async function updateSubject(
  subjectId: string,
  updates: Partial<CreateSubjectData>
): Promise<{ success: boolean; error?: string }> {
  try {
    await backendApi.patch(`/academic/subjects/${subjectId}`, updates);
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Update subject error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Delete a subject
 */
export async function deleteSubject(
  subjectId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await backendApi.delete(`/academic/subjects/${subjectId}`);
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Delete subject error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Get all option groups
 */
export async function getOptionGroups(): Promise<SubjectOptionGroup[]> {
  const { data } = await backendApi.get<SubjectOptionGroup[]>('/academic/subjects/option-groups');
  return data || [];
}

/**
 * Create an option group
 */
export async function createOptionGroup(
  groupData: CreateOptionGroupData
): Promise<{ success: boolean; group?: SubjectOptionGroup; error?: string }> {
  try {
    const { data } = await backendApi.post<SubjectOptionGroup>('/academic/subjects/option-groups', groupData);
    return { success: true, group: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create option group error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Get student's subject enrollments
 */
export async function getStudentSubjectEnrollments(
  studentId: string
): Promise<StudentSubjectEnrollment[]> {
  const { data } = await backendApi.get<StudentSubjectEnrollment[]>(`/students/${studentId}/subject-enrollments`);
  return data || [];
}

/**
 * Enroll student in a subject
 */
export async function enrollStudentInSubject(
  studentId: string,
  subjectCode: string,
  optionalGroupId?: string
): Promise<{ success: boolean; enrollment?: StudentSubjectEnrollment; error?: string }> {
  try {
    const { data } = await backendApi.post<StudentSubjectEnrollment>(`/students/${studentId}/subject-enrollments`, {
      subjectCode,
      optionalGroupId
    });
    return { success: true, enrollment: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Enroll student error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Withdraw student from a subject
 */
export async function withdrawStudentFromSubject(
  enrollmentId: string,
  reason?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await backendApi.post(`/academic/subjects/enrollments/${enrollmentId}/withdraw`, { reason });
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Withdraw student error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Validate option group selections for a student
 */
export async function validateOptionGroupSelections(
  studentId: string,
  groupId: string
): Promise<{
  valid: boolean;
  errors?: Array<{ field: string; message: string }>;
}> {
  const { data } = await backendApi.post<{ valid: boolean; errors?: Array<{ field: string; message: string }> }>(
    `/students/${studentId}/validate-option-group`,
    { groupId }
  );
  return data || { valid: false };
}

/**
 * Auto-enroll student in core subjects
 */
export async function autoEnrollCoreSubjects(
  studentId: string,
  classId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await backendApi.post(`/students/${studentId}/auto-enroll-core`, { classId });
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Auto-enroll core subjects error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}
