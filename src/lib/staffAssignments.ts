/**
 * Staff Assignments Service
 * DEPRECATED: staff_assignments table and related RPC functions do not exist in database
 * This file is kept for backwards compatibility but should not be used
 */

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
 * @deprecated - staff_assignments table does not exist in database
 */
export async function getUserStaffAssignments(
  _userId: string
): Promise<StaffAssignment[]> {
  console.warn('getUserStaffAssignments: staff_assignments table does not exist');
  return [];
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function getCurrentStaffAssignments(
  _userId: string
): Promise<StaffAssignment[]> {
  console.warn('getCurrentStaffAssignments: staff_assignments table does not exist');
  return [];
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function getClassStaffAssignments(
  _classId: string
): Promise<StaffAssignment[]> {
  console.warn('getClassStaffAssignments: staff_assignments table does not exist');
  return [];
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function isHomeroomTeacher(
  _userId: string,
  _classId: string
): Promise<boolean> {
  console.warn('isHomeroomTeacher: staff_assignments table does not exist');
  return false;
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function createStaffAssignment(
  _assignmentData: CreateStaffAssignmentData
): Promise<{ success: boolean; assignment?: StaffAssignment; error?: string }> {
  return { success: false, error: 'staff_assignments table does not exist in database' };
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function updateStaffAssignment(
  _assignmentId: string,
  _updates: Partial<CreateStaffAssignmentData>
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'staff_assignments table does not exist in database' };
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function endStaffAssignment(
  _assignmentId: string,
  _endDate?: string
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'staff_assignments table does not exist in database' };
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function deleteStaffAssignment(
  _assignmentId: string
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'staff_assignments table does not exist in database' };
}

/**
 * @deprecated - staff_assignments table does not exist in database
 */
export async function listTenantStaffAssignments(): Promise<StaffAssignment[]> {
  console.warn('listTenantStaffAssignments: staff_assignments table does not exist');
  return [];
}
