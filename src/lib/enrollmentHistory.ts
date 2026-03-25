/**
 * Enrollment History Service
 * Phase 2.2: Student placement with transfer/repeat tracking
 */

import { backendApi } from "@/lib/api/backendApi";

export interface EnrollmentHistory {
  id: string;
  student_id: string;
  class_id: string;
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
  class_id: string;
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
  try {
    // TODO: Create backend endpoint GET /academic/enrollment/current-class/:studentId
    const { data } = await backendApi.get<{ class_id: string | null }>(`/academic/enrollment/current-class/${studentId}`);
    return data?.class_id ?? null;
  } catch (error) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Get current class error:', error);
    return null;
  }
}

/**
 * Get enrollment history for a student
 */
export async function getStudentEnrollmentHistory(
  studentId: string
): Promise<EnrollmentHistory[]> {
  // TODO: Create backend endpoint GET /academic/enrollment/history/student/:studentId
  const { data } = await backendApi.get<EnrollmentHistory[]>(`/academic/enrollment/history/student/${studentId}`);
  return data || [];
}

/**
 * Get current enrollment for a student
 */
export async function getCurrentEnrollment(
  studentId: string
): Promise<EnrollmentHistory | null> {
  try {
    // TODO: Create backend endpoint GET /academic/enrollment/current/:studentId
    const { data } = await backendApi.get<EnrollmentHistory | null>(`/academic/enrollment/current/${studentId}`);
    return data ?? null;
  } catch {
    return null;
  }
}

/**
 * Create an enrollment
 */
export async function createEnrollment(
  enrollmentData: CreateEnrollmentData
): Promise<{ success: boolean; enrollment?: EnrollmentHistory; error?: string }> {
  try {
    // TODO: Create backend endpoint POST /academic/enrollment
    const { data } = await backendApi.post<EnrollmentHistory>("/academic/enrollment", enrollmentData);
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
    // TODO: Create backend endpoint POST /academic/enrollment/transfer
    await backendApi.post("/academic/enrollment/transfer", transferData);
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
    // TODO: Create backend endpoint POST /academic/enrollment/repeat
    await backendApi.post("/academic/enrollment/repeat", {
      student_id: studentId,
      class_id: currentClassId,
      exit_reason: exitReason,
    });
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
    // TODO: Create backend endpoint POST /academic/enrollment/exit
    await backendApi.post("/academic/enrollment/exit", {
      student_id: studentId,
      class_id: classId,
      exit_reason: exitReason,
      exit_date: exitDate,
    });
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
  // TODO: Create backend endpoint GET /academic/enrollment/history/class/:classId
  const { data } = await backendApi.get<EnrollmentHistory[]>(`/academic/enrollment/history/class/${classId}`);
  return data || [];
}

/**
 * Get currently enrolled students in a class
 */
export async function getCurrentClassEnrollments(
  classId: string
): Promise<EnrollmentHistory[]> {
  // TODO: Create backend endpoint GET /academic/enrollment/current-class-enrollments/:classId
  const { data } = await backendApi.get<EnrollmentHistory[]>(`/academic/enrollment/current-class-enrollments/${classId}`);
  return data || [];
}
