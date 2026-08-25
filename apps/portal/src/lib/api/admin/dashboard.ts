/**
 * Admin API - Dashboard, Users, Settings & Integrations
 */

import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';
import { fetchAllAcademicPrograms } from '../academic-program-pages';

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
  organization_id?: string | null;
  full_name: string;
  email?: string;
  phone?: string;
  role?: string;
  status?: string;
  created_at?: string;
  roles?: Array<{ role: string }>;
}

interface UserProfilePage {
  items: UserProfile[];
  pageInfo: { hasMore: boolean; nextCursor: string | null; total: number };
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
  return {
    totalStudents: data.totalStudents || 0,
    totalStaff: data.totalStaff || 0,
    activeClasses: 0,
    pendingEnrollments: 0,
  };
}

// ============================================================================
// USER & ROLE MANAGEMENT
// ============================================================================

/**
 * Fetch users with roles
 */
export async function fetchUsersWithRoles(
  _tenantId: string,
): Promise<UserProfile[]> {
  const { data } = await backendApi.get<UserProfile[]>(
    '/users/profiles-with-roles',
  );
  return data;
}

/**
 * Fetch tenant users with roles
 */
export async function fetchTenantUsersWithRoles(
  _tenantId: string,
  search = '',
): Promise<UserProfile[]> {
  return fetchAllRows<UserProfile>(
    async (cursor) => {
      const { data } = await backendApi.get<UserProfilePage>(
        '/users/profiles-with-roles/page',
        {
          params: {
            limit: 100,
            ...(search && { search }),
            ...(cursor && { cursor }),
          },
        },
      );
      return {
        data: data.items,
        meta: {
          hasMore: data.pageInfo.hasMore,
          nextCursor: data.pageInfo.nextCursor,
          total: data.pageInfo.total,
        },
      };
    },
    { resource: 'Tenant user directory' },
  );
}

/**
 * Fetch all roles
 */
export async function fetchAllRoles() {
  const { data } = await backendApi.get('/user-roles/all');
  return data;
}

// ============================================================================
// SCHOOL SETTINGS
// ============================================================================

/**
 * Fetch school settings
 */
export async function fetchSchoolSettings(
  tenantId: string,
): Promise<SchoolSettings | null> {
  try {
    const { data } = await backendApi.get<SchoolSettings | null>(
      `/organization/settings`,
      { params: { tenantId } },
    );
    return data;
  } catch {
    return null;
  }
}

/**
 * Update school settings
 */
export async function updateSchoolSettings(
  schoolId: string,
  settings: Partial<SchoolSettings>,
) {
  await backendApi.patch(`/organization/schools/${schoolId}`, settings);
}

/**
 * Fetch terms for a tenant
 */
export async function fetchTerms(tenantId: string): Promise<Term[]> {
  const { data } = await backendApi.get('/academic/terms', {
    params: { tenantId },
  });
  return data;
}

/**
 * Fetch academic years
 */
export async function fetchAcademicYears(
  _tenantId: string,
): Promise<AcademicYear[]> {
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
  return fetchAllAcademicPrograms<Program>();
}

/**
 * Create program
 */
export async function createProgram(
  program: Omit<Program, 'id' | 'departments'> & { tenant_id: string },
) {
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
export async function fetchIntegrations(
  _tenantId?: string,
): Promise<Integration[]> {
  const { data } = await backendApi.get<Integration[]>('/integrations');
  return data;
}

/**
 * Update integration config
 */
export async function updateIntegration(
  id: string,
  config: Partial<Integration>,
) {
  await backendApi.patch(`/integrations/${id}`, config);
}

/**
 * Test M-Pesa connection
 */
export async function testMpesaConnection(config: Record<string, unknown>) {
  const { data } = await backendApi.post(
    '/finance/settings/mpesa/test',
    config,
  );
  return data;
}

/**
 * Create API key
 */
export async function createApiKey(name: string, permissions: string[]) {
  // tenant is derived server-side from the JWT (sub); the backend
  // CreateApiKeyDto whitelists only name/permissions/rate_limit/expires_at,
  // so a client-supplied tenant_id would be rejected by forbidNonWhitelisted.
  const { data } = await backendApi.post('/security/api-keys', {
    name,
    permissions,
  });
  return data;
}
