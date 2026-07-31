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

// ============================================================================
// REFERENCE DATA
// ============================================================================

/**
 * Get departments for the caller's tenant.
 *
 * Backend resolves the tenant from the JWT and returns canonical department
 * IDs. POST /staff validates departmentId as a UUID, so names must never be
 * synthesized as identifiers here.
 */
export async function getDepartments(): Promise<Department[]> {
  const { data } = await backendApi.get<Department[]>('/departments');
  return (data || []).map(({ id, name }) => ({ id, name }));
}
