/**
 * Onboarding Reference Data API
 *
 * Centralized API for fetching reference data during onboarding.
 * All endpoints are authenticated via JWT - tenant context is derived from
 * the caller's token server-side (never sent from the client body).
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface Department {
  id: string;
  name: string;
}

export interface ClassSection {
  id: string;
  name: string;
}

export interface ImportedStaffMember {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  role: string;
  created_at: string;
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get departments for the caller's tenant.
 *
 * Backend (GET /imports/staff/departments) resolves the tenant from the JWT
 * and returns `{ name }[]`. The wizard dropdowns key by `id` and submit `name`,
 * so we synthesize `id` from `name` (department names are unique per tenant).
 */
export async function getDepartments(): Promise<Department[]> {
  const { data } = await backendApi.get<Array<{ name: string }>>(
    '/imports/staff/departments'
  );
  return (data || []).map((d) => ({ id: d.name, name: d.name }));
}

/**
 * Get class sections for the caller's tenant.
 *
 * Backend (GET /imports/staff/classes) resolves the tenant from the JWT and
 * returns `{ name, program }[]`. The wizard dropdowns key by `id` and submit
 * `name`, so we synthesize `id` from `name`.
 */
export async function getClassSections(): Promise<ClassSection[]> {
  const { data } = await backendApi.get<
    Array<{ name: string; program?: { name: string } | null }>
  >('/imports/staff/classes');
  return (data || []).map((c) => ({ id: c.name, name: c.name }));
}

// ============================================================================
// STAFF MANAGEMENT
// ============================================================================

/**
 * Get imported staff who have not yet activated their auth account.
 *
 * Backend (GET /imports/staff/imported-without-auth) resolves the tenant from
 * the JWT — no tenant id is sent from the client.
 */
export async function getImportedStaffWithoutAuth(): Promise<
  ImportedStaffMember[]
> {
  const { data } = await backendApi.get<ImportedStaffMember[]>(
    '/imports/staff/imported-without-auth'
  );
  return data || [];
}

/**
 * Create the profile record during invitation.
 *
 * tenant_id is NOT sent — the backend (POST /onboarding/invitation-profile)
 * forces it to the caller's JWT tenant server-side.
 */
export async function createInvitationProfile(profile: {
  id: string;
  school_id?: string;
  full_name: string;
  email: string;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
}): Promise<void> {
  await backendApi.post('/onboarding/invitation-profile', profile);
}
