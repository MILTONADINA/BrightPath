/**
 * Student Import API
 *
 * Centralized API for student import operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { getUser } from '@/lib/auth/authService';

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for student import.
 */
export async function getStudentImportContext() {
  const user = await getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: profile } = await backendApi.get<{
    tenant_id: string;
    school_id?: string | null;
  }>('/users/profile');

  if (!profile?.tenant_id) {
    throw new Error('No tenant found');
  }

  return { user, profile };
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get class sections for templates.
 */
export async function getClassSectionsForStudentImport(): Promise<
  { name: string }[]
> {
  const { data } = await backendApi.get<{ name: string }[]>(
    '/academics/classes/names'
  );
  return data;
}

/**
 * Get classes with program info for reference download.
 */
export async function getClassesWithPrograms(): Promise<
  Array<{ name: string; program?: { name: string } | null }>
> {
  const { data } = await backendApi.get<
    Array<{ name: string; program?: { name: string } | null }>
  >('/academics/classes');
  return data;
}

// ============================================================================
// DUPLICATE/LOOKUP CHECKS
// ============================================================================

/**
 * Check for duplicate admission number.
 */
export async function checkDuplicateAdmissionNumber(
  admissionNumber: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/students/lookup',
    { params: { admissionNumber } }
  );
  return data;
}

/**
 * Get class section by name.
 */
export async function getClassSectionByName(
  name: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/academics/classes/lookup',
    { params: { name: name.trim() } }
  );
  return data;
}

// ============================================================================
// PROFILE/STUDENT CREATION
// ============================================================================

/**
 * Create a student profile.
 */
export async function createStudentProfile(profileData: {
  full_name: string;
  email?: string;
  role?: string;
}): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(
    '/users/profiles',
    profileData
  );
  return data;
}

/**
 * Create student record.
 */
export async function createStudentRecord(studentData: {
  profile_id: string;
  admission_number: string;
  admission_date?: string | null;
  status: string;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_email?: string | null;
  guardian_relationship?: string | null;
  medical_info?: string | null;
}): Promise<void> {
  await backendApi.post('/students/import', studentData);
}

/**
 * Assign student to class.
 */
export async function assignStudentToClass(
  profileId: string,
  classId: string
): Promise<void> {
  await backendApi.patch(`/students/${profileId}/class`, {
    class_id: classId,
  });
}
