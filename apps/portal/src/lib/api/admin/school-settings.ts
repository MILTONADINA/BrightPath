import { patchSchoolProfile } from '../school-lifecycle';
/**
 * Admin API - School Settings Page, Research Projects & Programs Management
 */

import axios from 'axios';
import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import { fetchAcademicYearRows } from '../academic-list-pages';
import { readCommunicationSettings } from '../communication/tenant-wide-refusal';

/** Return a fallback when the backend responds 404 (endpoint not implemented). */
function nullOn404<T>(error: unknown, fallback: T): T {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
        return fallback;
    }
    throw error;
}

// ============================================================================
// SCHOOL SETTINGS PAGE
// ============================================================================

export interface SchoolPreferences {
    academic_year?: string;
    terms_per_year?: number;
    allow_online_payments?: boolean;
    allow_parent_portal?: boolean;
    allow_student_self_registration?: boolean;
    require_email_verification?: boolean;
    enable_sms?: boolean;
    enable_email?: boolean;
    enable_whatsapp?: boolean;
    default_language?: string;
}

export interface SchoolProfileData {
    id: string;
    name: string;
    type?: string;
    // Matches UpdateOrgSchoolDto: the backend column is `city`, not `region`.
    city?: string;
    address?: string;
    phone?: string;
    email?: string;
    code?: string;
    website?: string;
    // `motto` is returned top-level by GET /organization/schools/:id/basic
    // (read from the org settings JSON server-side) and accepted top-level by
    // PATCH /organization/schools/:id (UpdateOrgSchoolDto.motto).
    motto?: string;
    // Academic/System/Communication preferences (org settings JSON). Returned by
    // GET .../basic and accepted (nested) by PATCH .../schools/:id.
    preferences?: SchoolPreferences;
}

export interface CommunicationSettings {
    enable_sms: boolean;
    enable_whatsapp: boolean;
    enable_email: boolean;
}

export interface TenantConfigData {
    config: Record<string, unknown>;
}

/**
 * Fetch school profile data
 */
export async function fetchSchoolProfile(schoolId: string): Promise<SchoolProfileData | null> {
    // Canonical read: organizations row scoped to the caller's tenant.
    const { data } = await backendApi.get(`/organization/schools/${schoolId}/basic`);
    return data ?? null;
}

/**
 * Update school profile
 */
export async function updateSchoolProfile(schoolId: string, profile: Partial<SchoolProfileData>) {
    await patchSchoolProfile(schoolId, profile);
}

/**
 * Fetch tenant-wide academic years for school settings.
 * Academic years have no organization/school key in the canonical schema.
 */
export async function fetchAcademicYearsForSettings() {
    return fetchAcademicYearRows<Record<string, unknown>>();
}

/**
 * Fetch terms for an academic year
 */
export async function fetchTermsForAcademicYear(academicYearId: string) {
    const { data } = await backendApi.get<{ data: unknown[] }>('/academic/terms', {
        params: { academic_year_id: academicYearId }
    });
    return data.data;
}

/**
 * Fetch communication settings for tenant
 */
export async function fetchCommunicationSettings(_tenantId: string): Promise<CommunicationSettings | null> {
    // A 402 (subscription gate) means the communications add-on is not on this
    // tenant's plan — degrade to null so the tab shows defaults, not an error.
    // GET /communication/settings requires a tenant-wide grant (ADR-006), so a
    // school-scoped admin gets a deliberate 403 whose message says so; that one
    // refusal degrades to defaults. Any other 403 (role denial, missing tenant
    // context) is a real fault and is rethrown. The tenant comes from the JWT.
    return readCommunicationSettings<CommunicationSettings>([402, 404]);
}

/**
 * Save communication settings
 */
export async function saveCommunicationSettings(_tenantId: string, settings: CommunicationSettings) {
    // Tenant is derived server-side from the JWT. Sending tenant_id in the body
    // trips the global subscription guard (402), so only the channel flags are
    // posted; the backend scopes the write to the caller's tenant.
    await backendApi.post('/communication/settings', { ...settings });
}

/**
 * Fetch tenant config
 */
export async function fetchTenantConfig(tenantId: string): Promise<TenantConfigData | null> {
    // No backend tenant-config read endpoint exists yet; degrade to null so the
    // privacy/localization tabs render with sensible defaults instead of erroring.
    try {
        const { data } = await backendApi.get(`/organization/${tenantId}/config`);
        return data ?? null;
    } catch (error) {
        return nullOn404(error, null);
    }
}

/**
 * Save tenant config
 */
export async function saveTenantConfig(tenantId: string, config: Record<string, unknown>) {
    await backendApi.post(`/organization/${tenantId}/config`, { config });
}

// ============================================================================
// RESEARCH PROJECTS PAGE
// ============================================================================

export interface ResearchProject {
    id: string;
    title: string;
    'abstract': string | null;
    research_type: string;
    status: string;
    proposal_date: string | null;
    submission_date: string | null;
    defense_date: string | null;
    approval_date: string | null;
    document_url: string | null;
    keywords: string[] | null;
    created_at: string;
    student_program_enrollment_id: string;
    supervisor_id: string;
    co_supervisor_id: string | null;
    student_program_enrollments?: {
        registration_number: string;
        students?: { profiles?: { full_name: string } };
        programs?: { program_name: string };
    };
    supervisor?: { profiles?: { full_name: string } };
    co_supervisor?: { profiles?: { full_name: string } };
}

export interface StaffSupervisor {
    id: string;
    profiles?: { full_name: string };
}

export interface ProgramEnrollment {
    id: string;
    registration_number: string;
    students?: { profiles?: { full_name: string } };
    programs?: { program_name: string };
}

export interface ResearchProjectInput {
    academic_program_id?: string;
    title: string;
    'abstract'?: string;
    research_type: string;
    student_program_enrollment_id: string;
    supervisor_id: string;
    co_supervisor_id?: string;
    status?: string;
    proposal_date?: string;
    keywords?: string;
}

/**
 * Fetch research projects
 */
export async function fetchResearchProjects(_tenantId?: string): Promise<ResearchProject[]> {
  // Pages hold at most 100 rows; walk the cursor so rows past page 1 are not
  // silently dropped (INV-TRUTH-004).
  return fetchAllRows<ResearchProject>((after) =>
    backendApi.get<{ data: ResearchProject[] }>('/academic/research-projects', {
      params: { limit: 100, ...(after ? { after } : {}) },
    }),
    { resource: 'research projects' },
  );
}

/**
 * Fetch staff supervisors
 */
interface StaffResponse {
  id: string;
  first_name: string;
  last_name: string;
}

export async function fetchStaffSupervisors(_tenantId: string): Promise<StaffSupervisor[]> {
    // "supervisor" is not a StaffQueryDto role and therefore made the entire
    // request fail validation. Any staff member can be selected as a research
    // supervisor; materialize the bounded tenant-scoped staff catalogue.
    const rows = await fetchAllRows<StaffResponse>((after) =>
      backendApi.get<StaffResponse[]>('/staff', {
        params: { limit: 100, ...(after ? { after } : {}) },
      }),
      { resource: 'staff supervisor candidates' },
    );
    return rows.map((s) => ({
        id: s.id,
        profiles: { full_name: `${s.first_name} ${s.last_name}` }
    }));
}

/**
 * Fetch program enrollments
 */
export async function fetchProgramEnrollments(_tenantId?: string): Promise<ProgramEnrollment[]> {
  // A selection list must reach every student, not only the first page.
  return fetchAllRows<ProgramEnrollment>((after) =>
    backendApi.get<{ data: ProgramEnrollment[] }>('/academic/program-enrollments', {
      params: { limit: 100, ...(after ? { after } : {}) },
    }),
    { resource: 'program enrollments' },
  );
}

/**
 * Save research project (create or update)
 */
export async function saveResearchProject(
  _tenantId: string,
  data: ResearchProjectInput,
  existingId?: string
): Promise<void> {
  // Optional FK / date / text fields arrive from the dialog as empty strings
  // when left blank. The backend DTO marks them @IsOptional, but class-validator
  // @IsOptional only skips undefined/null — an empty string still hits @IsUUID /
  // @IsDateString and triggers a 400. Omit blank optionals so the common case
  // (no co-supervisor, no proposal date) succeeds.
  const payload: ResearchProjectInput = {
    ...data,
    abstract: data.abstract?.trim() || undefined,
    co_supervisor_id: data.co_supervisor_id?.trim() || undefined,
    status: data.status?.trim() || undefined,
    proposal_date: data.proposal_date?.trim() || undefined,
    keywords: data.keywords?.trim() || undefined,
  };
  if (existingId) {
    await backendApi.patch(`/academic/research-projects/${existingId}`, payload);
  } else {
    await backendApi.post('/academic/research-projects', payload);
  }
}

/**
 * Delete research project
 */
export async function deleteResearchProject(id: string): Promise<void> {
  await backendApi.delete(`/academic/research-projects/${id}`);
}
