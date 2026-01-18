/**
 * Data Operations API Service - Backend-First Architecture
 *
 * All data access goes through the NestJS backend API.
 */

import { backendApi } from './backendApi';

export interface CreateStudentParams {
  p_full_name: string;
  p_email: string;
  p_phone: string;
  p_date_of_birth: string | null;
  p_gender: string;
  p_admission_number: string;
  p_admission_date: string;
  p_guardian_name: string;
  p_guardian_phone: string;
  p_guardian_email: string;
  p_guardian_relationship: string;
  p_medical_info: string | null;
}

export interface CreateStaffParams {
  p_full_name: string;
  p_email: string;
  p_phone: string;
  p_role: string;
  p_department_id: string | null;
  p_hire_date: string;
}

export interface ImportLogBody {
  action: 'log_history';
  import_type: string;
  file_name: string;
  records_total: number;
  records_success: number;
  records_failed: number;
}

/**
 * Ensures a department exists by name for a school.
 */
export async function ensureDepartmentExists(schoolId: string, name: string): Promise<string | null> {
  const { data } = await backendApi.post<{ id: string } | null>('/organization/departments/ensure', {
    schoolId,
    name
  });
  return data?.id || null;
}

/**
 * Ensures a program exists by name for a school.
 */
export async function ensureProgramExists(schoolId: string, name: string): Promise<string | null> {
  const { data } = await backendApi.post<{ id: string } | null>('/academic/programs/ensure', {
    schoolId,
    name
  });
  return data?.id || null;
}

/**
 * Checks if a course exists by code.
 */
export async function checkCourseExists(code: string): Promise<boolean> {
  const { data } = await backendApi.get<{ exists: boolean }>('/academic/courses/check', {
    params: { code }
  });
  return data.exists;
}

/**
 * Creates a new course.
 */
export async function createCourse(params: { code: string, name: string, program_id: string | null, department_id: string | null, credits: number | null }) {
  await backendApi.post('/academic/courses', params);
}

/**
 * Creates a fee profile.
 */
export async function createFeeProfile(params: { tenant_id: string, school_id: string, name: string, amount: number, description?: string | null, is_mandatory: boolean }) {
  await backendApi.post('/finance/fee-profiles', params);
}

/**
 * Checks if a principal role is already taken in the school.
 */
export async function isPrincipalRoleTaken(_tenantId: string, schoolId: string): Promise<boolean> {
  const { data } = await backendApi.get<{ taken: boolean }>(`/organization/schools/${schoolId}/principal/check`);
  return data.taken;
}

/**
 * Calls the RPC to create a student with profile.
 */
export async function createStudentWithProfile(params: CreateStudentParams) {
  const { data } = await backendApi.post('/students/create-with-profile', params);
  return data;
}

/**
 * Calls the RPC to create a staff member atomically.
 */
export async function createStaffMemberAtomic(params: CreateStaffParams) {
  const { data } = await backendApi.post<{ success?: boolean; error?: string } | null>('/staff/create-atomic', params);
  return data;
}

/**
 * Logs import history via backend.
 */
export async function logImportExecution(body: ImportLogBody) {
  await backendApi.post('/data/import/log', body);
}

/**
 * Fetches existing programs for a school.
 */
export async function getProgramsForSchool(schoolId: string) {
  const { data } = await backendApi.get<{ id: string; name: string }[]>('/academic/programs', {
    params: { schoolId }
  });
  return data;
}

/**
 * Fetches existing departments for school.
 */
export async function getDepartmentsForSchool(schoolId: string) {
  const { data } = await backendApi.get<{ id: string; name: string }[]>('/organization/departments', {
    params: { schoolId }
  });
  return data;
}

/**
 * Fetches tenant and school ID for a user.
 */
export async function getUserProfileForImport(userId: string) {
  const { data } = await backendApi.get<{ tenant_id: string; school_id: string }>(`/users/profile/${userId}/import-context`);
  return data;
}

/**
 * Fetch a batch of data for table export.
 */
export async function fetchTableBatchForExport(
  table: string,
  columns: string[],
  from: number,
  to: number
) {
  const { data } = await backendApi.get<unknown[]>('/data/export/batch', {
    params: { table, columns: columns.join(','), from, to }
  });
  return data;
}
