/**
 * Staff Import API
 *
 * Centralized API for staff import operations and reference data.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface DepartmentRef {
  name: string;
}

export interface ClassRef {
  name: string;
  program?: { name: string } | null;
}

export interface StaffDuplicateCheck {
  email?: { id: string } | null;
  employeeNumber?: { id: string } | null;
}

export interface ProfileInsertData {
  id: string;
  full_name: string;
  tenant_id: string;
  school_id?: string;
  email?: string;
  phone?: string;
  date_of_birth?: string;
  gender?: string;
}

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for staff import
 */
export async function getStaffImportContext() {
  const { data } = await backendApi.get<{
    user: { id: string; email: string };
    profile: { tenant_id: string; school_id: string | null };
  }>('/imports/staff/context');
  return data;
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get departments for tenant (for reference download)
 */
export async function getDepartmentsForImport(_tenantId?: string): Promise<DepartmentRef[]> {
  const { data } = await backendApi.get<DepartmentRef[]>('/imports/staff/departments');
  return data || [];
}

/**
 * Get classes for tenant (for reference download)
 */
export async function getClassesForImport(_tenantId?: string): Promise<ClassRef[]> {
  const { data } = await backendApi.get<ClassRef[]>('/imports/staff/classes');
  return data || [];
}

// ============================================================================
// DUPLICATE CHECKS
// ============================================================================

/**
 * Check for duplicate email in profiles
 */
export async function checkDuplicateEmail(
  email: string,
  _tenantId?: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/imports/staff/check-email',
    { params: { email } }
  );
  return data;
}

/**
 * Check for duplicate employee number in staff
 */
export async function checkDuplicateEmployeeNumber(
  employeeNumber: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/imports/staff/check-employee-number',
    { params: { employeeNumber } }
  );
  return data;
}

// ============================================================================
// PROFILE CREATION
// ============================================================================

/**
 * Create a profile for import
 */
export async function createImportProfile(profileData: ProfileInsertData) {
  const { data } = await backendApi.post<{
    id: string;
    tenant_id: string;
    full_name: string;
    email: string;
    role: string;
    created_at: string;
  }>('/imports/staff/profile', profileData);
  return data;
}

// ============================================================================
// STAFF RECORD CREATION
// ============================================================================

export interface StaffRecordInsertData {
  profileId: string;
  employeeNumber?: string;
  department?: string;
  specialization?: string;
  qualification?: string;
  hireDate?: string;
}

/**
 * Create the staff (HR) record for an already-provisioned import profile.
 * Tenant is derived server-side; the staff row links to the imported person's
 * profile (profileId), not the importing admin.
 */
export async function createImportStaffRecord(record: StaffRecordInsertData) {
  const { data } = await backendApi.post<{
    id: string;
    user_id: string;
    profile_id: string | null;
  }>('/imports/staff/staff-record', record);
  return data;
}

// ============================================================================
// CLASS/DEPARTMENT ASSIGNMENT
// ============================================================================

/**
 * Find class section by name and assign class teacher
 */
export async function assignClassTeacher(
  className: string,
  teacherId: string,
  _tenantId?: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.post<{ id: string } | null>(
    '/imports/staff/assign-class-teacher',
    { className, teacherId }
  );
  return data;
}

/**
 * Find department by name and assign HOD
 */
export async function assignHOD(
  departmentName: string,
  hodId: string,
  _tenantId?: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.post<{ id: string } | null>(
    '/imports/staff/assign-hod',
    { departmentName, hodId }
  );
  return data;
}
