/**
 * Onboarding Reference Data API
 *
 * Centralized API for fetching reference data during onboarding.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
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
  email: string;
  phone: string | null;
  role: string;
  created_at: string;
}

// ============================================================================
// USER & TENANT
// ============================================================================

/**
 * Get current user for onboarding context
 */
export async function getCurrentUserForOnboarding() {
  const { data } = await backendApi.get<{ id: string; email: string } | null>('/auth/me');
  return data;
}

/**
 * Get tenant ID and school ID for current user
 */
export async function getUserOnboardingContext(userId: string) {
  const { data } = await backendApi.get<{ tenant_id: string; school_id: string | null }>(
    `/users/${userId}/onboarding-context`
  );
  return data;
}

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get departments for tenant
 */
export async function getDepartments(_tenantId?: string): Promise<Department[]> {
  const { data } = await backendApi.get<Department[]>('/onboarding/departments');
  return data || [];
}

/**
 * Get class sections for tenant
 */
export async function getClassSections(_tenantId?: string): Promise<ClassSection[]> {
  const { data } = await backendApi.get<ClassSection[]>('/onboarding/class-sections');
  return data || [];
}

// ============================================================================
// STAFF MANAGEMENT
// ============================================================================

/**
 * Get imported staff without auth users
 */
export async function getImportedStaffWithoutAuth(
  _tenantId?: string
): Promise<ImportedStaffMember[]> {
  const { data } = await backendApi.get<ImportedStaffMember[]>(
    '/onboarding/imported-staff-without-auth'
  );
  return data || [];
}

/**
 * Create profile during invitation
 */
export async function createInvitationProfile(profile: {
  id: string;
  tenant_id: string;
  school_id?: string;
  full_name: string;
  email: string;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: string | null;
}): Promise<void> {
  await backendApi.post('/onboarding/invitation-profile', profile);
}
