/**
 * Staff Assignments Service
 * Phase 2.1: Class, subject, and homeroom assignments
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface StaffAssignment {
  id: string;
  user_id: string;
  tenant_id: string;
  class_section_id?: string;
  is_homeroom_teacher: boolean;
  subject_code?: string;
  effective_from: string;
  effective_to?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateStaffAssignmentData {
  user_id: string;
  class_section_id?: string;
  is_homeroom_teacher?: boolean;
  subject_code?: string;
  effective_from?: string;
  effective_to?: string;
}

/**
 * Get staff assignments for a user
 */
export async function getUserStaffAssignments(
  userId: string
): Promise<StaffAssignment[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('staff_assignments')
    .select('id, user_id, tenant_id, class_section_id, is_homeroom_teacher, subject_code, effective_from, effective_to, created_at, updated_at')
    .eq('user_id', userId)
    .order('effective_from', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get current assignments for a user
 */
export async function getCurrentStaffAssignments(
  userId: string
): Promise<StaffAssignment[]> {
  const now = new Date().toISOString();

  const { data, error } = await (supabase as Record<string, unknown>)
    .from('staff_assignments')
    .select('id, user_id, tenant_id, class_section_id, is_homeroom_teacher, subject_code, effective_from, effective_to, created_at, updated_at')
    .eq('user_id', userId)
    .lte('effective_from', now)
    .or(`effective_to.is.null,effective_to.gt.${now}`)
    .order('effective_from', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get assignments for a class
 */
export async function getClassStaffAssignments(
  classId: string
): Promise<StaffAssignment[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('staff_assignments')
    .select('id, user_id, tenant_id, class_section_id, is_homeroom_teacher, subject_code, effective_from, effective_to, created_at, updated_at')
    .eq('class_section_id', classId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Check if user is homeroom teacher for a class
 */
export async function isHomeroomTeacher(
  userId: string,
  classId: string
): Promise<boolean> {
  const { data, error } = await (supabase as Record<string, unknown>).rpc('is_homeroom_teacher', {
    p_user_id: userId,
    p_class_id: classId
  });

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Check homeroom teacher error:', error);
    return false;
  }

  return data || false;
}

/**
 * Create a staff assignment
 */
export async function createStaffAssignment(
  assignmentData: CreateStaffAssignmentData
): Promise<{ success: boolean; assignment?: StaffAssignment; error?: string }> {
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
      .from('staff_assignments')
      .insert({
        ...assignmentData,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, assignment: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create staff assignment error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Update a staff assignment
 */
export async function updateStaffAssignment(
  assignmentId: string,
  updates: Partial<CreateStaffAssignmentData>
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase as Record<string, unknown>)
      .from('staff_assignments')
      .update(updates)
      .eq('id', assignmentId);

    if (error) throw error;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Update staff assignment error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * End a staff assignment
 */
export async function endStaffAssignment(
  assignmentId: string,
  endDate?: string
): Promise<{ success: boolean; error?: string }> {
  return updateStaffAssignment(assignmentId, {
    effective_to: endDate || new Date().toISOString()
  });
}

/**
 * Delete a staff assignment
 */
export async function deleteStaffAssignment(
  assignmentId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase as Record<string, unknown>)
      .from('staff_assignments')
      .delete()
      .eq('id', assignmentId);

    if (error) throw error;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Delete staff assignment error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * List all staff assignments for tenant
 */
export async function listTenantStaffAssignments(): Promise<StaffAssignment[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('staff_assignments')
    .select('id, user_id, tenant_id, class_section_id, is_homeroom_teacher, subject_code, effective_from, effective_to, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
