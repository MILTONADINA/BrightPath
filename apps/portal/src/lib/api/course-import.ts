/**
 * Course Import API
 *
 * Centralized API for course import operations and reference data.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * NOTE: there is no dedicated `/imports/course/*` controller. These helpers are
 * repointed onto the existing, live academic routes:
 *   - context     -> GET /auth/context  ({ tenantId })
 *   - programs    -> GET /academic/programs
 *   - departments -> GET /departments
 *   - course-code / program / department lookups derive from those same lists
 *     client-side (the lists are already tenant-scoped server-side).
 * The bulk create still loops rows through POST /academic/courses
 * (see CourseImport.tsx), which is the working create path.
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

interface ProgramRow {
  id: string;
  program_name?: string | null;
  name?: string | null;
}

interface DepartmentRow {
  id: string;
  name: string;
}

interface CourseRow {
  id: string;
  course_code?: string | null;
  code?: string | null;
}

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for course import.
 *
 * Repointed to GET /auth/context, which returns the caller's tenant id derived
 * from the JWT. The course create (POST /academic/courses) and the lookups below
 * all re-derive tenant scope server-side from the token, so `school_id`/`user`
 * are not load-bearing here — we surface `tenant_id` for the existing callers.
 */
export async function getCourseImportContext() {
  const { data } = await backendApi.get<{ tenantId: string | null }>(
    '/auth/context'
  );
  return {
    user: { id: '', email: '' },
    profile: { tenant_id: data?.tenantId ?? '', school_id: null as string | null },
  };
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get programs for tenant (for template dropdown)
 */
export async function getProgramsForImport(_tenantId?: string): Promise<ProgramRef[]> {
  const { data } = await backendApi.get<ProgramRow[]>('/academic/programs');
  return (data || []).map((p) => ({
    id: p.id,
    name: p.program_name ?? p.name ?? '',
  }));
}

/**
 * Get departments for tenant (for template dropdown)
 */
export async function getDepartmentsForCourseImport(
  _tenantId?: string
): Promise<DepartmentRef[]> {
  const { data } = await backendApi.get<DepartmentRow[]>('/departments');
  return (data || []).map((d) => ({ id: d.id, name: d.name }));
}

// ============================================================================
// DUPLICATE/LOOKUP CHECKS
// ============================================================================

/**
 * Check for duplicate course code.
 *
 * Derived from GET /academic/courses (tenant-scoped server-side); we match the
 * course_code client-side.
 */
export async function checkDuplicateCourseCode(
  code: string
): Promise<{ id: string } | null> {
  const { data } = await backendApi.get<CourseRow[]>('/academic/courses');
  const match = (data || []).find(
    (c) => (c.course_code ?? c.code ?? '').toLowerCase() === code.toLowerCase()
  );
  return match ? { id: match.id } : null;
}

/**
 * Get program by name.
 *
 * Derived from GET /academic/programs; matches program_name case-insensitively.
 */
export async function getProgramByName(
  name: string,
  _tenantId?: string
): Promise<{ id: string } | null> {
  const programs = await getProgramsForImport();
  const match = programs.find(
    (p) => p.name.toLowerCase() === name.toLowerCase()
  );
  return match?.id ? { id: match.id } : null;
}

/**
 * Get department by name.
 *
 * Derived from GET /departments; matches name case-insensitively.
 */
export async function getDepartmentByName(name: string): Promise<{ id: string } | null> {
  const departments = await getDepartmentsForCourseImport();
  const match = departments.find(
    (d) => d.name.toLowerCase() === name.toLowerCase()
  );
  return match?.id ? { id: match.id } : null;
}
