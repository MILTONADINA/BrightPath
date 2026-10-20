/**
 * Subject Catalog Service - Backend-First Architecture
 * Phase 2.3: Institution-level subjects and option groups
 */

import { backendApi } from "@/lib/api/backendApi";
import { fetchAllSubjectRows } from "@/lib/api/subject-pages";
import { fetchAllRows } from "@/lib/api/pagination";
import { sortRows } from "@/lib/api/row-order";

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
  return fetchAllSubjectRows<SubjectCatalog>();
}

/**
 * Get subjects for a specific class
 */
export async function getClassSubjects(
  classId: string,
  level: string
): Promise<SubjectCatalog[]> {
  const { data } = await backendApi.get<SubjectCatalog[]>(`/classes/${classId}/subjects`, {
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
  const rows = await fetchAllRows<SubjectOptionGroup>(
    (after) =>
      backendApi.get('/academic/subjects/option-groups', {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
    { resource: 'Subject option groups' },
  );
  // Keyset pages arrive by id; the screen lists groups alphabetically.
  return sortRows(rows, (row) => row.name);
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
