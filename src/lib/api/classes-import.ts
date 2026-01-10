/**
 * Classes Import API
 *
 * Centralized API for class/section import operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import { getUser } from '@/lib/auth/authService';

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for class import.
 */
export async function getClassImportContext() {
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
 * Get programs for template dropdown.
 */
export async function getProgramsForClassImport(): Promise<{ name: string }[]> {
  const { data } = await backendApi.get<{ name: string }[]>(
    '/academics/programs'
  );
  return data;
}

// ============================================================================
// LOOKUPS
// ============================================================================

/**
 * Get program by name.
 */
export async function getProgramForClass(
  programName: string,
  _schoolId: string | null
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/academics/programs/lookup',
    { params: { name: programName } }
  );
  return data;
}

/**
 * Check for duplicate class name in program.
 */
export async function checkDuplicateClassName(
  className: string,
  programId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/academics/classes/lookup',
    { params: { name: className, programId } }
  );
  return data;
}

/**
 * Get academic year by name.
 */
export async function getAcademicYearByName(
  yearName: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/academics/years/lookup',
    { params: { name: yearName } }
  );
  return data;
}

/**
 * Get teacher by email.
 */
export async function getTeacherByEmail(
  email: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/staff/lookup',
    { params: { email: email.trim() } }
  );
  return data;
}

// ============================================================================
// CLASS CREATION
// ============================================================================

/**
 * Create class section.
 */
export async function createClassSection(data: {
  name: string;
  program_id: string;
  capacity?: number | null;
  academic_year_id?: string | null;
  class_teacher_id?: string | null;
}): Promise<void> {
  await backendApi.post('/academics/classes', data);
}
