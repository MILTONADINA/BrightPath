/**
 * Admin API Service
 * 
 * Handles admin dashboard and school management operations via NestJS backend
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface AdminStats {
    totalStudents: number;
    totalStaff: number;
    activeClasses: number;
    pendingEnrollments: number;
}

export interface UserProfile {
    id: string;
    full_name: string;
    email?: string;
    phone?: string;
    role?: string; // Legacy field?
    status?: string;
    created_at?: string;
    roles?: Array<{ role: string }>;
}

export interface SchoolSettings {
    id: string;
    name: string;
    address?: string;
    phone?: string;
    email?: string;
    logo_url?: string;
    academic_year_start?: string;
    academic_year_end?: string;
    timezone?: string;
}

export interface Term {
    id: string;
    academic_year_id?: string;
    name: string;
    term_number?: number;
    start_date: string;
    end_date: string;
    is_current: boolean;
}

export interface AcademicYear {
    id: string;
    name: string;
    start_date: string;
    end_date: string;
    is_current: boolean;
}

export interface Program {
    id: string;
    name: string;
    code?: string;
    description?: string;
    duration_years?: number;
    department_id?: string;
    departments?: { name: string };
}


export interface Integration {
    id: string;
    name: string;
    type: string;
    is_enabled: boolean;
    config?: Record<string, unknown>;
    last_sync?: string;
}

// ============================================================================
// ADMIN DASHBOARD
// ============================================================================

/**
 * Fetch admin dashboard stats
 */
export async function fetchAdminStats(_tenantId: string): Promise<AdminStats> {
    const { data } = await backendApi.get('/organization/metrics');
    // Map backend response to AdminStats
    // Backend returns { totalStudents, totalStaff, ... }
    return {
        totalStudents: data.totalStudents || 0,
        totalStaff: data.totalStaff || 0,
        activeClasses: 0, // Backend metrics incomplete
        pendingEnrollments: 0, // Backend metrics incomplete
    };
}

// ============================================================================
// USER & ROLE MANAGEMENT
// ============================================================================

/**
 * Fetch users with roles
 */
export async function fetchUsersWithRoles(_tenantId: string): Promise<UserProfile[]> {
    const { data } = await backendApi.get('/users/profiles');
    return data;
}

/**
 * Fetch tenant users with roles
 * Backend-first: Uses /users/profiles-with-roles endpoint
 */
export async function fetchTenantUsersWithRoles(_tenantId: string): Promise<UserProfile[]> {
    const { data } = await backendApi.get<UserProfile[]>('/users/profiles-with-roles');
    return data;
}

/**
 * Fetch all roles
 */
export async function fetchAllRoles() {
    const { data } = await backendApi.get('/users/roles');
    return data;
}

// ============================================================================
// SCHOOL SETTINGS
// ============================================================================

/**
 * Fetch school settings
 */
export async function fetchSchoolSettings(tenantId: string): Promise<SchoolSettings | null> {
    // This endpoint may need to be added to OrganizationController
    // For now assuming a potential endpoint
    try {
    const { data } = await backendApi.get<SchoolSettings | null>(
      `/organization/settings`,
      { params: { tenantId } }
    );
    return data;
  } catch {
    return null;
  }
}

/**
 * Update school settings
 */
export async function updateSchoolSettings(schoolId: string, settings: Partial<SchoolSettings>) {
    await backendApi.patch(`/organization/schools/${schoolId}`, settings);
}

/**
 * Fetch terms for a tenant
 */
export async function fetchTerms(tenantId: string): Promise<Term[]> {
    const { data } = await backendApi.get('/academic/terms', {
        params: { tenantId }
    });
    return data;
}

/**
 * Fetch academic years
 */
export async function fetchAcademicYears(_tenantId: string): Promise<AcademicYear[]> {
    const { data } = await backendApi.get('/academic/years');
    return data;
}

// ============================================================================
// PROGRAMS MANAGEMENT
// ============================================================================

/**
 * Fetch programs
 */
export async function fetchPrograms(_tenantId: string): Promise<Program[]> {
    const { data } = await backendApi.get('/academic/programs');
    return data;
}

/**
 * Create program
 */
export async function createProgram(program: Omit<Program, 'id' | 'departments'> & { tenant_id: string }) {
    await backendApi.post('/academic/programs', program);
}

/**
 * Update program
 */
export async function updateProgram(id: string, program: Partial<Program>) {
    await backendApi.patch(`/academic/programs/${id}`, program);
}

/**
 * Delete program
 */
export async function deleteProgram(id: string) {
    await backendApi.delete(`/academic/programs/${id}`);
}


// ============================================================================
// INTEGRATIONS
// ============================================================================

/**
 * Fetch integrations
 */
export async function fetchIntegrations(_tenantId?: string): Promise<Integration[]> {
  const { data } = await backendApi.get<Integration[]>('/integrations');
  return data;
}

/**
 * Update integration config
 */
export async function updateIntegration(id: string, config: Partial<Integration>) {
    await backendApi.patch(`/integrations/${id}`, config);
}

/**
 * Connect a new integration
 */
export async function connectIntegration(tenantId: string, provider: string, config?: Record<string, unknown>) {
    await backendApi.post('/integrations', {
        tenant_id: tenantId,
        provider,
        config
    });
}

/**
 * Test M-Pesa connection
 */
export async function testMpesaConnection(config: Record<string, unknown>) {
    const { data } = await backendApi.post('/integrations/mpesa/test', config);
    return data;
}

/**
 * Create API key
 */
export async function createApiKey(tenantId: string, name: string, permissions: string[]) {
    const { data } = await backendApi.post('/integrations/api-keys', {
        tenant_id: tenantId,
        name,
        permissions
    });
    return data;
}

// ============================================================================
// SCHOOL SETTINGS PAGE
// ============================================================================

export interface SchoolProfileData {
    id: string;
    name: string;
    type?: string;
    region?: string;
    address?: string;
    phone?: string;
    email?: string;
    code?: string;
    website?: string;
    motto?: string;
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
    const { data } = await backendApi.get(`/organization/schools/${schoolId}`);
    return data;
}

/**
 * Update school profile
 */
export async function updateSchoolProfile(schoolId: string, profile: Partial<SchoolProfileData>) {
    await backendApi.patch(`/organization/schools/${schoolId}`, profile);
}

/**
 * Fetch academic years for school settings
 */
export async function fetchAcademicYearsForSettings(schoolId: string) {
    const { data } = await backendApi.get('/academic/years', {
        params: { schoolId, limit: 1 }
    });
    return data;
}

/**
 * Fetch terms for an academic year
 */
export async function fetchTermsForAcademicYear(academicYearId: string) {
    const { data } = await backendApi.get('/academic/terms', {
        params: { academic_year_id: academicYearId }
    });
    return data;
}

/**
 * Fetch communication settings for tenant
 */
export async function fetchCommunicationSettings(tenantId: string): Promise<CommunicationSettings | null> {
    const { data } = await backendApi.get('/communication/settings', {
        params: { tenantId }
    });
    return data;
}

/**
 * Save communication settings
 */
export async function saveCommunicationSettings(tenantId: string, settings: CommunicationSettings) {
    await backendApi.post('/communication/settings', {
        tenant_id: tenantId,
        ...settings
    });
}

/**
 * Fetch tenant config
 */
export async function fetchTenantConfig(tenantId: string): Promise<TenantConfigData | null> {
    const { data } = await backendApi.get(`/organization/${tenantId}/config`);
    return data;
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
    abstract: string | null;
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
    title: string;
    abstract: string;
    research_type: string;
    student_program_enrollment_id: string;
    supervisor_id: string;
    co_supervisor_id: string;
    status: string;
    proposal_date: string;
    keywords: string;
}

/**
 * Fetch research projects
 */
export async function fetchResearchProjects(_tenantId?: string): Promise<ResearchProject[]> {
  const { data } = await backendApi.get<ResearchProject[]>('/academic/research-projects');
  return data;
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
    const { data } = await backendApi.get<StaffResponse[]>('/staff', {
        params: { role: 'supervisor' }
    });
    return data.map((s) => ({
        id: s.id,
        profiles: { full_name: `${s.first_name} ${s.last_name}` }
    }));
}

/**
 * Fetch program enrollments
 */
export async function fetchProgramEnrollments(_tenantId?: string): Promise<ProgramEnrollment[]> {
  const { data } = await backendApi.get<ProgramEnrollment[]>('/academic/program-enrollments');
  return data;
}

/**
 * Save research project (create or update)
 */
export async function saveResearchProject(
  _tenantId: string,
  data: ResearchProjectInput,
  existingId?: string
): Promise<void> {
  if (existingId) {
    await backendApi.patch(`/academic/research-projects/${existingId}`, data);
  } else {
    await backendApi.post('/academic/research-projects', data);
  }
}

/**
 * Delete research project
 */
export async function deleteResearchProject(id: string): Promise<void> {
  await backendApi.delete(`/academic/research-projects/${id}`);
}

// ============================================================================
// PROGRAMS MANAGEMENT PAGE
// ============================================================================

export interface ProgramDetail {
    id: string;
    program_code: string;
    program_name: string;
    program_type: string;
    faculty: string | null;
    department: string | null;
    duration_years: number;
    credit_hours_required: number | null;
    description: string | null;
    is_active: boolean;
    created_at: string;
}

export interface ProgramFormData {
    program_code: string;
    program_name: string;
    program_type: string;
    faculty: string;
    department: string;
    duration_years: string;
    credit_hours_required: string;
    description: string;
    is_active: boolean;
}

/**
 * Fetch programs with full details
 */
interface ProgramResponse {
  id: string;
  name: string;
  code?: string;
  type?: string;
  faculty?: string | null;
  department?: string | null;
  duration_years?: number;
  credit_hours_required?: number | null;
  description?: string | null;
  is_active?: boolean;
  created_at?: string;
}

export async function fetchProgramsWithDetails(_tenantId: string): Promise<ProgramDetail[]> {
    const { data } = await backendApi.get<ProgramResponse[]>('/academic/programs');
    return data.map((p) => ({
        id: p.id,
        program_name: p.name,
        program_code: p.code || '',
        program_type: p.type || 'Standard',
        faculty: p.faculty || null,
        department: p.department || null,
        duration_years: p.duration_years || 0,
        credit_hours_required: p.credit_hours_required || null,
        description: p.description || null,
        is_active: p.is_active ?? true,
        created_at: p.created_at || '',
    }));
}

/**
 * Fetch program enrollment counts
 */
export async function fetchProgramEnrollmentCounts(
    _tenantId: string
): Promise<Record<string, number>> {
    const { data } = await backendApi.get('/academic/programs/enrollment-counts');
    return data;
}

/**
 * Save program (create or update)
 */
export async function saveProgramWithDetails(
    tenantId: string,
    _schoolId: string,
    data: ProgramFormData,
    existingId?: string
): Promise<void> {
    const payload = {
        code: data.program_code,
        name: data.program_name,
        description: data.description,
        // Backend DTO might match or need adaptation
    };
    
    if (existingId) {
        await backendApi.patch(`/academic/programs/${existingId}`, payload);
    } else {
        await backendApi.post('/academic/programs', { ...payload, tenant_id: tenantId });
    }
}

// ============================================================================
// ACTIVITY LOGS
// ============================================================================

export interface ActivityLog {
    id: string;
    action: string;
    entity_type: string;
    entity_id?: string;
    actor_id?: string;
    metadata?: Record<string, unknown>;
    created_at: string;
}

/**
 * Fetch recent admin activity
 * Backend-first: Uses /audit-logs endpoint
 */
export async function fetchAdminRecentActivity(limit = 5): Promise<ActivityLog[]> {
    const { data } = await backendApi.get<ActivityLog[]>('/security/audit-logs', {
        params: { limit }
    });
    return data;
}

// ============================================================================
// Cost Monitoring
// ============================================================================

export interface CostMetricsData {
  apiRequests: { current: number; estimated: number; limit: number | null };
  databaseSize: { current: number; estimated: number; limit: number | null };
  storage: { current: number; estimated: number; limit: number | null };
  realtimeConnections: { current: number; estimated: number; limit: number | null };
  estimatedMonthlyCost: number;
  costBreakdown: { database: number; storage: number; api: number; realtime: number };
}

export async function fetchCostMetrics(): Promise<CostMetricsData> {
  const { data } = await backendApi.get<CostMetricsData>('/admin/cost-metrics');
  return data;
}
