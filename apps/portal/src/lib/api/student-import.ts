/**
 * Student Import API
 *
 * Centralized API for student import operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 *
 * Every call below targets a REAL routed backend endpoint:
 *   - GET  /users/me/profile          (UsersController)
 *   - GET  /classes                   (ClassesController, paginated envelope)
 *   - GET  /students?search=          (StudentsController, {success,data} envelope)
 *   - POST /students/create-with-profile (StudentsCreateWithProfileController)
 *   - PATCH /students/:profileId/class   (StudentsEnrollOpsController)
 * Backend has no `/academics/*`, `/students/lookup`, `/users/profiles`, or
 * `/students/import`-with-tenant routes — those were dead wiring (R10-14, R10-15).
 */

import { backendApi } from './backendApi';
import { getUser } from '@/lib/auth/authService';
import { fetchAllNumberedRows } from './pagination';

interface ResumeRecord {
  tenantId: string;
  admissionNumber: string;
  studentId: string;
  profileId: string | null;
  state: 'awaiting_class' | 'class_failed';
}

const RESUME_KEY = 'brightpath:student-import:resume';
let currentTenantId = '';
let currentStudent: ResumeRecord | null = null;
let resumeCandidate: ResumeRecord | null = null;

function readResume(): ResumeRecord | null {
  try {
    const value = sessionStorage.getItem(RESUME_KEY);
    return value ? JSON.parse(value) as ResumeRecord : null;
  } catch {
    return null;
  }
}

function writeResume(record: ResumeRecord | null): void {
  currentStudent = record;
  try {
    if (record) sessionStorage.setItem(RESUME_KEY, JSON.stringify(record));
    else sessionStorage.removeItem(RESUME_KEY);
  } catch {
    // The in-memory record still supports retry when storage is unavailable.
  }
}

function markClassFailure(): void {
  const record = currentStudent ?? readResume();
  if (record) writeResume({ ...record, state: 'class_failed' });
}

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
  }>('/users/me/profile');

  if (!profile?.tenant_id) {
    throw new Error('No tenant found');
  }

  currentTenantId = profile.tenant_id;
  currentStudent = readResume();
  resumeCandidate = null;

  return { user, profile };
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/** Paginated `{ data, meta }` envelope returned by GET /classes. */
interface ClassesListResponse {
  data: Array<{ id: string; name: string }>;
  meta?: { total: number; page: number; limit: number; hasMore: boolean };
}

/**
 * Fetch every class (section) for the current tenant. The classes list endpoint
 * is paginated (default limit 25), so page through `meta.hasMore` to build a
 * complete reference list for templates and name lookups.
 */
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
  }, { resource: 'Student import class reference list' });
}

/**
 * Get class names for templates.
 */
export async function getClassSectionsForStudentImport(
  _tenantId?: string
): Promise<{ name: string }[]> {
  const classes = await fetchAllClasses();
  return classes.map((c) => ({ name: c.name }));
}

/**
 * Get classes for reference download. Classes are grouped by grade level rather
 * than program, so `program` is reported as null (honest — there is no
 * class→program relation on the backend model).
 */
export async function getClassesWithPrograms(
  _tenantId?: string
): Promise<Array<{ name: string; program?: { name: string } | null }>> {
  const classes = await fetchAllClasses();
  return classes.map((c) => ({ name: c.name, program: null }));
}

// ============================================================================
// DUPLICATE/LOOKUP CHECKS
// ============================================================================

/**
 * Check for a duplicate admission number via the searchable students list.
 * GET /students?search= returns an unwrapped array (the `{success,data}`
 * envelope is unwrapped by the api-client response interceptor).
 */
export async function checkDuplicateAdmissionNumber(
  admissionNumber: string
): Promise<{ id: string } | null> {
  const needle = admissionNumber.trim();
  if (!needle) return null;
  const { data } = await backendApi.get<
    Array<{ id: string; admission_number?: string | null }>
  >('/students', { params: { search: needle, limit: 50 } });
  const rows = Array.isArray(data) ? data : [];
  const match = rows.find(
    (s) =>
      (s.admission_number ?? '').trim().toLowerCase() === needle.toLowerCase()
  );
  const pending = readResume();
  if (
    match && pending?.state === 'class_failed' &&
    pending.tenantId === currentTenantId &&
    pending.admissionNumber.toLowerCase() === needle.toLowerCase()
  ) {
    resumeCandidate = pending;
    return null;
  }
  return match ? { id: match.id } : null;
}

/**
 * Resolve a class (section) id by its name (case-insensitive, trimmed).
 */
export async function getClassSectionByName(
  name: string,
  _tenantId: string
): Promise<{ id: string } | null> {
  const needle = name.trim().toLowerCase();
  if (!needle) return null;
  try {
    const classes = await fetchAllClasses();
    const match = classes.find((c) => c.name.trim().toLowerCase() === needle);
    if (!match) throw new Error(`Class "${name.trim()}" was not found`);
    return { id: match.id };
  } catch (error) {
    markClassFailure();
    throw error;
  }
}

// ============================================================================
// STUDENT CREATION (atomic)
// ============================================================================

export interface ImportStudentInput {
  full_name: string;
  email?: string | null;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
  admission_number: string;
  admission_date?: string | null;
  guardian_name?: string | null;
  guardian_phone?: string | null;
  guardian_email?: string | null;
  guardian_relationship?: string | null;
  guardian_id?: string | null;
  medical_info?: string | null;
}

/**
 * Create a student + linked guardian atomically via the routed
 * POST /students/create-with-profile endpoint (the same path the bulk CSV
 * importer uses). Replaces the former three-call profile→record→assign
 * sequence that targeted non-existent /users/profiles + /students/import routes.
 *
 * Returns the created student id so the caller can assign a class.
 */
export async function createStudentWithProfileFromImport(
  input: ImportStudentInput,
  tenantDay: string,
): Promise<{ id: string; profile_id?: string | null }> {
  if (
    resumeCandidate?.tenantId === currentTenantId &&
    resumeCandidate.admissionNumber.toLowerCase() === input.admission_number.trim().toLowerCase()
  ) {
    const resumed = resumeCandidate;
    resumeCandidate = null;
    currentStudent = resumed;
    return { id: resumed.studentId, profile_id: resumed.profileId };
  }
  const { data } = await backendApi.post<{
    id: string;
    profile_id?: string | null;
  }>(
    '/students/create-with-profile',
    {
      p_full_name: input.full_name,
      p_email:
        (input.email && input.email.trim()) ||
        `${input.admission_number}@students.local`,
      p_phone: input.phone || '',
      p_date_of_birth: input.date_of_birth || null,
      p_gender: input.gender || 'male',
      p_admission_number: input.admission_number,
      // This pure API mapper has no calendar authority. Its caller resolves
      // the tenant day once; UTC/device fallback would misfile @db.Date rows
      // around midnight (INV-TIME-001).
      p_admission_date: input.admission_date || tenantDay,
      p_guardian_name: input.guardian_name || '',
      p_guardian_phone: input.guardian_phone || '',
      p_guardian_email: input.guardian_email || '',
      p_guardian_relationship: input.guardian_relationship || 'guardian',
      ...(input.guardian_id ? { p_guardian_id: input.guardian_id } : {}),
      p_medical_info: input.medical_info || null,
    }
  );
  writeResume({
    tenantId: currentTenantId,
    admissionNumber: input.admission_number.trim(),
    studentId: data.id,
    profileId: data.profile_id ?? null,
    state: 'awaiting_class',
  });
  return data;
}

/**
 * Assign a student to a class. The backend keys the assignment off the student's
 * profile id (PATCH /students/:profileId/class).
 */
export async function assignStudentToClass(
  profileId: string,
  classId: string
): Promise<void> {
  try {
    await backendApi.patch(`/students/${profileId}/class`, {
      class_id: classId,
    });
    writeResume(null);
  } catch (error) {
    markClassFailure();
    throw error;
  }
}
