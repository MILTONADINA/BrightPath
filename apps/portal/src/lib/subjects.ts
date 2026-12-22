/**
 * Subject Catalog Service - Backend-First Architecture
 * Phase 2.3: Institution-level subjects and option groups
 */

import { API_OPERATIONS } from "@brightpath/shared/api";
import { backendApi } from "@/lib/api/backendApi";
import { fetchAllSubjectRows } from "@/lib/api/subject-pages";
import { fetchSubjectOptionGroupRows } from "@/lib/api/academic-list-pages";

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ""));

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
  const { data } = await backendApi.get<SubjectCatalog[]>(at('ClassesSubjectsController_getSubjects', classId), {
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
    const { data } = await backendApi.post<SubjectCatalog>(at('SubjectsAdminController_create'), subjectData);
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
    await backendApi.patch(at('SubjectsAdminController_update', subjectId), updates);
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
    await backendApi.delete(at('SubjectsAdminController_remove', subjectId));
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
  return fetchSubjectOptionGroupRows<SubjectOptionGroup>();
}

/**
 * Create an option group
 */
export async function createOptionGroup(
  groupData: CreateOptionGroupData
): Promise<{ success: boolean; group?: SubjectOptionGroup; error?: string }> {
  try {
    const { data } = await backendApi.post<SubjectOptionGroup>(at('SubjectsController_createOptionGroup'), groupData);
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
    await backendApi.post(at('SubjectsWithdrawController_withdraw', enrollmentId), { reason });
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
  _studentId: string,
  _groupId: string
): Promise<{
  valid: boolean;
  errors?: Array<{ field: string; message: string }>;
}> {
  throw new Error('Learner option-group validation is not available. The learner selection rule and authority have not been specified.');
}

/**
 * Auto-enroll student in core subjects
 */
export async function autoEnrollCoreSubjects(
  studentId: string,
  classId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await backendApi.post(at('BillingSubjectEnrollmentController_autoEnrollCore', studentId), { classId });
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Auto-enroll core subjects error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}
