/**
 * Classes Import API
 *
 * Centralized API for class/section import operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * Every call below targets a REAL routed backend endpoint:
 *   - GET  /users/me/profile        (UsersController)
 *   - GET  /academic/grade-levels   (AcademicGradeLevelsController)
 *   - GET  /academic/years          (AcademicController)
 *   - GET  /classes                 (ClassesController, paginated envelope)
 *   - GET  /staff?search=           (StaffController, paginated envelope)
 *   - POST /classes                 (ClassesController)
 *
 * The backend keys classes off a grade level (not a "program"), so the wizard's
 * level/program column is resolved against grade levels. Backend has no
 * `/academics/*` (plural) controller nor any `/lookup` route — those were dead
 * wiring (R10-14, R10-15).
 */

import { backendApi } from './backendApi';
import { postClass } from './classes-create';
import { getUser } from '@/lib/auth/authService';
import { fetchAllNumberedRows, fetchAllRows } from './pagination';
import { fetchAcademicYearRows } from './academic-list-pages';

// ============================================================================
// USER CONTEXT
// ============================================================================

/**
 * Get current user context for class import. Surfaces organization_id because
 * POST /classes requires it.
 */
export async function getClassImportContext() {
  const user = await getUser();
  if (!user) throw new Error('Not authenticated');

  const { data: profile } = await backendApi.get<{
    tenant_id: string;
    school_id?: string | null;
    organization_id?: string | null;
  }>('/users/me/profile');

  if (!profile?.tenant_id) {
    throw new Error('No tenant found');
  }

  return { user, profile };
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

interface GradeLevelRow {
  id: string;
  name: string;
  organization_id?: string | null;
}

async function fetchGradeLevels(organizationId?: string | null): Promise<GradeLevelRow[]> {
  const rows = await fetchAllRows<GradeLevelRow>(async (after) =>
    backendApi.get<{ data: GradeLevelRow[]; meta: { hasMore: boolean; nextCursor: string | null } }>(
      '/academic/grade-levels',
      { params: { limit: 100, after } },
    ), { resource: 'Class import grade levels' });
  return organizationId
    ? rows.filter((level) => level.organization_id === organizationId)
    : rows;
}

/**
 * Get grade levels for the template dropdown (the wizard's "program" column).
 */
export async function getProgramsForClassImport(
  organizationId?: string | null,
): Promise<{ name: string }[]> {
  const levels = await fetchGradeLevels(organizationId);
  return levels.map((g) => ({ name: g.name }));
}

// ============================================================================
// LOOKUPS
// ============================================================================

/**
 * Resolve the grade level id behind the wizard's "program"/level column name.
 */
export async function getProgramForClass(
  programName: string,
  organizationId: string | null
): Promise<{ id: string } | null> {
  const needle = programName.trim().toLowerCase();
  if (!needle) return null;
  const levels = await fetchGradeLevels(organizationId);
  const match = levels.find((g) => g.name.trim().toLowerCase() === needle);
  return match ? { id: match.id } : null;
}

/** Paginated `{ data, meta }` envelope returned by GET /classes. */
interface ClassesListResponse {
  data: Array<{ id: string; name: string }>;
  meta?: { hasMore: boolean };
}

async function fetchAllClasses(): Promise<Array<{ id: string; name: string }>> {
  const limit = 100;
  return fetchAllNumberedRows(async (page) => {
    const { data } = await backendApi.get<
      ClassesListResponse | Array<{ id: string; name: string }>
    >('/classes', { params: { page, limit } });
    // GET /classes is hoisted to a single envelope; the backendApi interceptor
    // unwraps it to the bare array, so accept both the array and the legacy
    // { data } form.
    const rows = Array.isArray(data)
      ? data
      : Array.isArray(data?.data)
        ? data.data
        : [];
    // Legacy { data, meta } exposes meta.hasMore; the hoisted bare-array form
    // drops meta (interceptor keeps only data), so fall back to a short-page check.
    const hasMore =
      !Array.isArray(data) && data?.meta !== undefined
        ? Boolean(data.meta.hasMore)
        : rows.length >= limit;
    return {
      data: rows.map((c) => ({ id: c.id, name: c.name })),
      meta: { hasMore, page, limit },
    };
  }, { resource: 'Class import reference list' });
}

/**
 * Check for a duplicate class name. Class names are unique within a tenant on
 * the backend, so the match is by name (the `programId` arg is retained for the
 * caller's signature but the backend has no program→class relation).
 */
export async function checkDuplicateClassName(
  className: string,
  _programId: string
): Promise<{ id: string } | null> {
  const needle = className.trim().toLowerCase();
  if (!needle) return null;
  const classes = await fetchAllClasses();
  const match = classes.find((c) => c.name.trim().toLowerCase() === needle);
  return match ? { id: match.id } : null;
}

/**
 * Resolve an academic year id by name (case-insensitive).
 */
export async function getAcademicYearByName(
  yearName: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const needle = yearName.trim().toLowerCase();
  if (!needle) return null;
  const rows = await fetchAcademicYearRows<{ id: string; name: string }>();
  const match = rows.find((y) => y.name.trim().toLowerCase() === needle);
  return match ? { id: match.id } : null;
}

/** Paginated `{ data, meta }` envelope returned by GET /staff. */
interface StaffListResponse {
  data: Array<{ id: string; email?: string | null }>;
}

/**
 * Resolve a staff (teacher) id by email via the searchable staff list.
 */
export async function getTeacherByEmail(
  email: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const needle = email.trim().toLowerCase();
  if (!needle) return null;
  const { data } = await backendApi.get<StaffListResponse>('/staff', {
    params: { search: needle, limit: 25 },
  });
  const rows = Array.isArray(data?.data) ? data.data : [];
  const match = rows.find((s) => (s.email ?? '').trim().toLowerCase() === needle);
  return match ? { id: match.id } : null;
}

// ============================================================================
// CLASS CREATION
// ============================================================================

export interface CreateClassSectionInput {
  name: string;
  /** Resolved grade level id (from the wizard's "program"/level column). */
  program_id: string;
  organization_id: string;
  academic_year_id: string;
  capacity?: number | null;
  class_teacher_id?: string | null;
}

/**
 * Create a class via the routed POST /classes endpoint. The wizard's
 * `program_id` is the resolved grade level id (the backend's class key). The
 * backend derives tenant_id from the authenticated caller.
 */
export async function createClassSection(
  input: CreateClassSectionInput
): Promise<void> {
  await postClass({
    name: input.name,
    organization_id: input.organization_id,
    academic_year_id: input.academic_year_id,
    grade_level_id: input.program_id,
    capacity:
      input.capacity != null && !Number.isNaN(input.capacity)
        ? input.capacity
        : undefined,
    class_teacher_id: input.class_teacher_id ?? undefined,
  });
}
