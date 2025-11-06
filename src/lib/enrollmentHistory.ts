/**
 * Enrollment History Service
 * Phase 2.2: Student placement with transfer/repeat tracking
 */

import { supabase } from "@/integrations/supabase/client.ts";

export interface EnrollmentHistory {
  id: string;
  student_id: string;
  class_section_id: string;
  tenant_id: string;
  enrolled_at: string;
  exited_at?: string;
  is_repeat: boolean;
  is_transfer: boolean;
  exit_reason?: string;
  transfer_from_class_id?: string;
  house?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateEnrollmentData {
  student_id: string;
  class_section_id: string;
  enrolled_at?: string;
  is_repeat?: boolean;
  is_transfer?: boolean;
  transfer_from_class_id?: string;
  house?: string;
}

export interface TransferStudentData {
  student_id: string;
  from_class_id: string;
  to_class_id: string;
  exit_reason: string;
  transfer_date?: string;
}

/**
 * Get current class for a student
 */
export async function getCurrentClass(studentId: string): Promise<string | null> {
  const { data, error } = await (supabase as Record<string, unknown>).rpc('get_current_class', {
    p_student_id: studentId
  });

  if (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Get current class error:', error);
    return null;
  }

  return data;
}

/**
 * Get enrollment history for a student
 */
export async function getStudentEnrollmentHistory(
  studentId: string
): Promise<EnrollmentHistory[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('enrollment_history')
    .select('id, student_id, class_section_id, tenant_id, enrolled_at, exited_at, is_repeat, is_transfer, exit_reason, transfer_from_class_id, house, created_at, updated_at')
    .eq('student_id', studentId)
    .order('enrolled_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get current enrollment for a student
 */
export async function getCurrentEnrollment(
  studentId: string
): Promise<EnrollmentHistory | null> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('enrollment_history')
    .select('id, student_id, class_section_id, tenant_id, enrolled_at, exited_at, is_repeat, is_transfer, exit_reason, transfer_from_class_id, house, created_at, updated_at')
    .eq('student_id', studentId)
    .is('exited_at', null)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // No rows
    throw error;
  }

  return data;
}

/**
 * Create an enrollment
 */
export async function createEnrollment(
  enrollmentData: CreateEnrollmentData
): Promise<{ success: boolean; enrollment?: EnrollmentHistory; error?: string }> {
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
      .from('enrollment_history')
      .insert({
        ...enrollmentData,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

    return { success: true, enrollment: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create enrollment error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Transfer a student to a new class
 */
export async function transferStudent(
  transferData: TransferStudentData
): Promise<{ success: boolean; error?: string }> {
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

    const transferDate = transferData.transfer_date || new Date().toISOString();

    // Close current enrollment
    const { error: closeError } = await (supabase as Record<string, unknown>)
      .from('enrollment_history')
      .update({
        exited_at: transferDate,
        exit_reason: transferData.exit_reason
      })
      .eq('student_id', transferData.student_id)
      .eq('class_section_id', transferData.from_class_id)
      .is('exited_at', null);

    if (closeError) throw closeError;

    // Create new enrollment
    const { error: createError } = await (supabase as Record<string, unknown>)
      .from('enrollment_history')
      .insert({
        student_id: transferData.student_id,
        class_section_id: transferData.to_class_id,
        tenant_id: profile.tenant_id,
        enrolled_at: transferDate,
        is_transfer: true,
        transfer_from_class_id: transferData.from_class_id
      });

    if (createError) throw createError;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Transfer student error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Mark student as repeating a year
 */
export async function markStudentRepeating(
  studentId: string,
  currentClassId: string,
  exitReason: string
): Promise<{ success: boolean; error?: string }> {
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

    const now = new Date().toISOString();

    // Close current enrollment
    const { error: closeError } = await (supabase as Record<string, unknown>)
      .from('enrollment_history')
      .update({
        exited_at: now,
        exit_reason: exitReason
      })
      .eq('student_id', studentId)
      .eq('class_section_id', currentClassId)
      .is('exited_at', null);

    if (closeError) throw closeError;

    // Create new enrollment for repeat
    const { error: createError } = await (supabase as Record<string, unknown>)
      .from('enrollment_history')
      .insert({
        student_id: studentId,
        class_section_id: currentClassId,
        tenant_id: profile.tenant_id,
        enrolled_at: now,
        is_repeat: true
      });

    if (createError) throw createError;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Mark student repeating error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Graduate/exit a student
 */
export async function exitStudent(
  studentId: string,
  classId: string,
  exitReason: string,
  exitDate?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await (supabase as Record<string, unknown>)
      .from('enrollment_history')
      .update({
        exited_at: exitDate || new Date().toISOString(),
        exit_reason: exitReason
      })
      .eq('student_id', studentId)
      .eq('class_section_id', classId)
      .is('exited_at', null);

    if (error) throw error;

    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Exit student error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Get enrollment history for a class
 */
export async function getClassEnrollmentHistory(
  classId: string
): Promise<EnrollmentHistory[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('enrollment_history')
    .select('id, student_id, class_section_id, tenant_id, enrolled_at, exited_at, is_repeat, is_transfer, exit_reason, transfer_from_class_id, house, created_at, updated_at')
    .eq('class_section_id', classId)
    .order('enrolled_at', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Get currently enrolled students in a class
 */
export async function getCurrentClassEnrollments(
  classId: string
): Promise<EnrollmentHistory[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('enrollment_history')
    .select('id, student_id, class_section_id, tenant_id, enrolled_at, exited_at, is_repeat, is_transfer, exit_reason, transfer_from_class_id, house, created_at, updated_at')
    .eq('class_section_id', classId)
    .is('exited_at', null)
    .order('enrolled_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
