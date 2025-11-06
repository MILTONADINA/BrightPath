/**
 * Subject Catalog Service
 * Phase 2.3: Institution-level subjects and option groups
 */

import { supabase } from "@/integrations/supabase/client.ts";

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
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('subject_catalog')
    .select('id, tenant_id, subject_code, name, department_id, is_core, optional_group_id, applicable_levels, weighting, credits, description, created_at, updated_at')
    .order('name');

  if (error) throw error;
  return data || [];
}

/**
 * Get subjects for a specific class
 */
export async function getClassSubjects(
  classId: string,
  level: string
): Promise<SubjectCatalog[]> {
  const { data, error } = await (supabase as Record<string, unknown>).rpc('get_class_subjects', {
    p_class_id: classId,
    p_level: level
  });

  if (error) throw error;
  return data || [];
}

/**
 * Create a subject in catalog
 */
export async function createSubject(
  subjectData: CreateSubjectData
): Promise<{ success: boolean; subject?: SubjectCatalog; error?: string }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: profile } = await (supabase as Record<string, unknown>)
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return { success: false, error: 'User profile not found' };
    }

    const { data, error } = await (supabase as Record<string, unknown>)
      .from('subject_catalog')
      .insert({
        ...subjectData,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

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
    const { error } = await (supabase as Record<string, unknown>)
      .from('subject_catalog')
      .update(updates)
      .eq('id', subjectId);

    if (error) throw error;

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
    const { error } = await (supabase as Record<string, unknown>)
      .from('subject_catalog')
      .delete()
      .eq('id', subjectId);

    if (error) throw error;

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
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('subject_option_groups')
    .select('id, tenant_id, name, description, min_selections, max_selections, created_at, updated_at')
    .order('name');

  if (error) throw error;
  return data || [];
}

/**
 * Create an option group
 */
export async function createOptionGroup(
  groupData: CreateOptionGroupData
): Promise<{ success: boolean; group?: SubjectOptionGroup; error?: string }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: profile } = await (supabase as Record<string, unknown>)
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return { success: false, error: 'User profile not found' };
    }

    const { data, error } = await (supabase as Record<string, unknown>)
      .from('subject_option_groups')
      .insert({
        ...groupData,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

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
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('student_subject_enrollment')
    .select('id, student_id, subject_catalog_id, enrolled_at, withdrawn_at, created_at, updated_at')
    .eq('student_id', studentId)
    .is('withdrawn_at', null)
    .order('enrolled_at');

  if (error) throw error;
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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { data: profile } = await (supabase as Record<string, unknown>)
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return { success: false, error: 'User profile not found' };
    }

    const { data, error } = await (supabase as Record<string, unknown>)
      .from('student_subject_enrollment')
      .insert({
        student_id: studentId,
        subject_code: subjectCode,
        optional_group_id: optionalGroupId,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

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
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    const { error } = await (supabase as Record<string, unknown>)
      .from('student_subject_enrollment')
      .update({
        withdrawn_at: new Date().toISOString(),
        changed_by: user.id,
        change_reason: reason
      })
      .eq('id', enrollmentId);

    if (error) throw error;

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
  const { data, error } = await (supabase as Record<string, unknown>).rpc('validate_option_group_selections', {
    p_student_id: studentId,
    p_group_id: groupId
  });

  if (error) throw error;
  return data;
}

/**
 * Auto-enroll student in core subjects
 */
export async function autoEnrollCoreSubjects(
  studentId: string,
  classId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase as Record<string, unknown>).rpc('auto_enroll_core_subjects', {
      p_student_id: studentId,
      p_class_id: classId
    });

    if (error) throw error;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Auto-enroll core subjects error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}
