/**
 * Course Import API
 *
 * Centralized API for course import operations and reference data.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface ProgramRef {
  id?: string;
  name: string;
}

export interface DepartmentRef {
  id?: string;
  name: string;
}

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for course import
 */
export async function getCourseImportContext() {
  const { data } = await backendApi.get<{
    user: { id: string; email: string };
    profile: { tenant_id: string; school_id: string | null };
  }>('/imports/course/context');
  return data;
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get programs for tenant (for template dropdown)
 */
export async function getProgramsForImport(_tenantId?: string): Promise<ProgramRef[]> {
  const { data } = await backendApi.get<ProgramRef[]>('/imports/course/programs');
  return data || [];
}

/**
 * Get departments for tenant (for template dropdown)
 */
export async function getDepartmentsForCourseImport(
  _tenantId?: string
): Promise<DepartmentRef[]> {
  const { data } = await backendApi.get<DepartmentRef[]>('/imports/course/departments');
  return data || [];
}

// ============================================================================
// DUPLICATE/LOOKUP CHECKS
// ============================================================================

/**
 * Check for duplicate course code
 */
export async function checkDuplicateCourseCode(
  code: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/imports/course/check-code',
    { params: { code } }
  );
  return data;
}

/**
 * Get program by name
 */
export async function getProgramByName(
  name: string,
  _tenantId?: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/imports/course/program-by-name',
    { params: { name } }
  );
  return data;
}

/**
 * Get department by name
 */
export async function getDepartmentByName(name: string): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<{ id: string } | null>(
    '/imports/course/department-by-name',
    { params: { name } }
  );
  return data;
}
