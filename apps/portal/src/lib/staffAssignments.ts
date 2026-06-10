/**
 * Staff Assignments Service - Backend-First Architecture
 * Phase 2.1: Class, subject, and homeroom assignments
 */

import { backendApi } from "@/lib/api/backendApi";

export interface StaffAssignment {
  id: string;
  user_id: string;
  tenant_id: string;
  class_id: string;
  is_class_teacher: boolean;
  subject_code?: string;
  effective_from: string;
  effective_to?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateStaffAssignmentData {
  user_id: string;
  class_id?: string;
  is_class_teacher?: boolean;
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
  const { data } = await backendApi.get<StaffAssignment[]>(`/staff/${userId}/assignments`);
  return data || [];
}

/**
 * Get current assignments for a user
 */
export async function getCurrentStaffAssignments(
  userId: string
): Promise<StaffAssignment[]> {
  const { data } = await backendApi.get<StaffAssignment[]>(`/staff/${userId}/assignments/current`);
  return data || [];
}

/**
 * Get assignments for a class
 */
export async function getClassStaffAssignments(
  classId: string
): Promise<StaffAssignment[]> {
  const { data } = await backendApi.get<StaffAssignment[]>(`/academic/classes/${classId}/staff-assignments`);
  return data || [];
}

/**
 * Check if user is homeroom teacher for a class
 */
export async function isHomeroomTeacher(
  userId: string,
  classId: string
): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ isHomeroomTeacher: boolean }>(
      `/staff/${userId}/is-homeroom-teacher/${classId}`
    );
    return data?.isHomeroomTeacher || false;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Check homeroom teacher error:', error);
    return false;
  }
}

/**
 * Create a staff assignment
 */
export async function createStaffAssignment(
  assignmentData: CreateStaffAssignmentData
): Promise<{ success: boolean; assignment?: StaffAssignment; error?: string }> {
  try {
    const { data } = await backendApi.post<StaffAssignment>('/staff/assignments', assignmentData);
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
  // GATED: PATCH /staff/assignments/:id has no backend route. The backend's
  // /staff/assignments controller manages staff_subject_assignments
  // (staffId/subjectId/classId) and has no update endpoint or the
  // effective_from/effective_to/is_class_teacher columns this legacy
  // "backend-first" shape assumed (the table it targets was never built).
  // This module has no importers; the function is retained only so the few
  // internal callers below resolve, but it no longer fires a doomed request.
  void assignmentId;
  void updates;
  return {
    success: false,
    error: 'Staff assignment update is not supported by the backend',
  };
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
    await backendApi.delete(`/staff/assignments/${assignmentId}`);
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
  const { data } = await backendApi.get<StaffAssignment[]>('/staff/assignments');
  return data || [];
}
