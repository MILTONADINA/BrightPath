/**
 * Data Operations API Service - Backend-First Architecture
 *
 * All data access goes through the NestJS backend API.
 *
 * Every call below targets a REAL routed backend endpoint. The backend has no
 * dedicated `/ensure`, `/check`, `/create-atomic`, or `/organization/departments`
 * routes — those were dead wiring (R10-17, R10-18). "Ensure" and "check" are
 * implemented client-side over the routed list + create endpoints:
 *   - GET/POST /departments            (DepartmentsController)
 *   - GET/POST /academic/programs      (AcademicProgramsCoursesController)
 *   - GET/POST /academic/courses       (AcademicCoursesController)
 *   - POST     /staff                  (StaffController)
 *   - POST     /finance/fee-profiles   (FinancePlatformWritesController)
 *   - GET      /users/me/profile       (UsersController)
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

/** Generate a deterministic-ish code from a name (uppercase, alnum, capped). */
function deriveCode(name: string, prefix: string): string {
  const slug = name.replace(/[^a-zA-Z0-9]+/g, '').toUpperCase().slice(0, 8);
  return `${slug || prefix}-${Date.now().toString(36).toUpperCase().slice(-4)}`;
}

/**
 * Ensures a department exists by name for a school. Looks the name up in the
 * routed departments list; creates it via POST /departments if missing.
 */
export async function ensureDepartmentExists(schoolId: string, name: string): Promise<string | null> {
  const target = name.trim();
  if (!target) return null;
  const existing = await getDepartmentsForSchool(schoolId);
  const match = existing.find(
    (d) => (d.name ?? '').trim().toLowerCase() === target.toLowerCase()
  );
  if (match) return match.id;
  const { data } = await backendApi.post<{ id: string } | null>('/departments', {
    name: target,
    school_id: schoolId || undefined,
  });
  return data?.id ?? null;
}

/**
 * Ensures a program exists by name for a school. Looks the name up in the
 * routed programs list; creates it via POST /academic/programs if missing.
 */
export async function ensureProgramExists(schoolId: string, name: string): Promise<string | null> {
  const target = name.trim();
  if (!target) return null;
  const existing = await getProgramsForSchool(schoolId);
  const match = existing.find(
    (p) => (p.name ?? '').trim().toLowerCase() === target.toLowerCase()
  );
  if (match) return match.id;
  const { data } = await backendApi.post<{ id: string } | null>('/academic/programs', {
    program_name: target,
    program_code: deriveCode(target, 'PROG'),
    program_type: 'general',
    // duration_years is REQUIRED on CreateProgramDto (no @IsOptional); omitting
    // it 400s the auto-create. A sane 1-year default lets validation pass so the
    // course-import can link to a freshly created program.
    duration_years: 1,
  });
  return data?.id ?? null;
}

/**
 * Checks if a course exists by code via the routed courses list.
 */
export async function checkCourseExists(code: string): Promise<boolean> {
  const target = code.trim().toUpperCase();
  if (!target) return false;
  const { data } = await backendApi.get<Array<{ course_code?: string | null }>>(
    '/academic/courses'
  );
  const rows = Array.isArray(data) ? data : [];
  return rows.some(
    (c) => (c.course_code ?? '').trim().toUpperCase() === target
  );
}

/**
 * Creates a new course via the routed POST /academic/courses endpoint, mapping
 * the import's field names to the backend DTO (course_code/course_name/...).
 *
 * NOTE: department_id is accepted (the CSV importer resolves a department UUID)
 * but is NOT forwarded — CreateCourseDto whitelists only program_id (no
 * department_id), and the `courses` table has no department column, so the
 * course→program link is the only persistable linkage at create time. Sending
 * department_id would trip the global ValidationPipe (forbidNonWhitelisted) and
 * 400 every import row that carries a department.
 */
export async function createCourse(params: { code: string, name: string, program_id: string | null, department_id: string | null, credits: number | null }) {
  await backendApi.post('/academic/courses', {
    course_code: params.code.trim().toUpperCase(),
    course_name: params.name.trim(),
    credit_hours: params.credits ?? 0,
    level: 1,
    program_id: params.program_id ?? undefined,
  });
}

/**
 * Creates a fee profile. The backend derives tenant_id from the caller, so it
 * must NOT be sent (forbidNonWhitelisted would reject the request).
 */
export async function createFeeProfile(params: { tenant_id: string, school_id: string, name: string, amount: number, description?: string | null, is_mandatory: boolean }) {
  await backendApi.post('/finance/fee-profiles', {
    name: params.name,
    amount: params.amount,
    description: params.description ?? undefined,
    is_mandatory: params.is_mandatory,
    school_id: params.school_id || undefined,
  });
}

/**
 * Whether a principal role is already taken in the school.
 *
 * The backend exposes no principal-uniqueness endpoint and POST /staff does not
 * assign a role (roles are granted via the invitation flow), so there is no
 * server-side check to call here. Return false (no client-side block) rather
 * than 404 against a non-existent route — the invitation path enforces roles.
 */
export async function isPrincipalRoleTaken(_tenantId: string, _schoolId: string): Promise<boolean> {
  return false;
}

/**
 * Calls the routed POST /students/create-with-profile to create a student.
 */
export async function createStudentWithProfile(params: CreateStudentParams) {
  const { data } = await backendApi.post('/students/create-with-profile', params);
  return data;
}

/**
 * Creates a staff member via the routed POST /staff endpoint, mapping the
 * import's snake_case params to the backend CreateStaffDto. Returns a
 * {success,error} envelope so the CSV importer's contract is preserved.
 */
export async function createStaffMemberAtomic(
  params: CreateStaffParams
): Promise<{ success: boolean; error?: string; id?: string }> {
  try {
    const { data } = await backendApi.post<{ id?: string } | null>('/staff', {
      fullName: params.p_full_name,
      email: params.p_email,
      phone: params.p_phone || 'N/A',
      hireDate: params.p_hire_date,
      departmentId: params.p_department_id ?? undefined,
    });
    return { success: true, id: data?.id };
  } catch (error: unknown) {
    const message =
      (error as { response?: { data?: { message?: string } } })?.response?.data
        ?.message ||
      (error instanceof Error ? error.message : 'Failed to create staff');
    return { success: false, error: String(message) };
  }
}

/**
 * Logs import history via backend.
 */
export async function logImportExecution(body: ImportLogBody) {
  await backendApi.post('/data/import/log', body);
}

/**
 * Fetches existing programs for a school. Normalizes the backend's
 * `program_name` field to `name` for the import callers.
 */
export async function getProgramsForSchool(schoolId: string) {
  const { data } = await backendApi.get<
    Array<{ id: string; name?: string | null; program_name?: string | null }>
  >('/academic/programs', {
    params: { schoolId },
  });
  const rows = Array.isArray(data) ? data : [];
  return rows.map((p) => ({ id: p.id, name: p.name ?? p.program_name ?? '' }));
}

/**
 * Fetches existing departments for a school via the routed GET /departments.
 */
export async function getDepartmentsForSchool(schoolId: string) {
  const { data } = await backendApi.get<{ id: string; name: string }[]>('/departments', {
    params: { schoolId }
  });
  return Array.isArray(data) ? data : [];
}

/**
 * Fetches tenant and school ID for the current user. Import always runs as the
 * authenticated caller, so this resolves to GET /users/me/profile (there is no
 * per-user import-context route).
 */
export async function getUserProfileForImport(_userId?: string) {
  const { data } = await backendApi.get<{ tenant_id: string; school_id: string }>(
    '/users/me/profile'
  );
  return data;
}

/**
 * Tenant-scoped data export via the real POST /backup/export route. (The former
 * GET /data/export/batch route was never mounted on the backend — dead wiring.)
 */
export async function exportTenantBackup() {
  const { data } = await backendApi.post('/backup/export');
  return data;
}

/**
 * Records a GDPR right-to-erasure request for the caller's tenant via the real
 * POST /settings/data-privacy/deletion-request route. tenant_id and the
 * requester are derived server-side from the JWT. The request is recorded
 * (audit-logged, status "pending") and processed out-of-band — it does NOT
 * perform an immediate destructive delete, so callers must surface a "request
 * recorded" message rather than a "permanently removed" confirmation.
 */
export async function requestDataDeletion(params?: {
  reason?: string;
  categories?: string[];
}): Promise<{ id: string; status: string; requested_at: string }> {
  const { data } = await backendApi.post(
    '/settings/data-privacy/deletion-request',
    params ?? {}
  );
  return data as { id: string; status: string; requested_at: string };
}
