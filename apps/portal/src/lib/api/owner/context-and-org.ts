/**
 * Owner API — Context & Organization
 */

import { backendApi } from '../backendApi';
import { prodConsole } from "@/lib/production-logger";
import type {
  OwnerContext,
  Organization,
  OrganizationSchool,
  OwnerOrgViaRoles,
  UpdateOrganizationInput,
} from './types-and-context';

// ============================================================================
// OWNER CONTEXT
// ============================================================================

/**
 * Fetch current owner's organization context.
 * Replaces direct Supabase queries to org_users/user_roles tables.
 * Backend endpoint: GET /owner/context
 */
export async function fetchOwnerContext(): Promise<OwnerContext | null> {
  try {
    const { data } = await backendApi.get<OwnerContext>('/owner/context');
    return data;
  } catch (error) {
    prodConsole.warn('[OwnerAPI] Failed to fetch owner context:', error);
    return null;
  }
}

// ============================================================================
// ORGANIZATION
// ============================================================================

/**
 * Fetch organizations for current tenant.
 * Backend endpoint: GET /owner/organizations (exists)
 */
export async function fetchOwnerOrganization(): Promise<Organization | null> {
  const { data } = await backendApi.get<Organization[]>('/owner/organizations');
  return data?.[0] ?? null;
}

/**
 * Fetch organization by ID.
 * Backend endpoint: GET /owner/organizations/:id (exists)
 */
export async function fetchOrganizationById(
  organizationId: string
): Promise<Organization> {
  const { data } = await backendApi.get<Organization>(
    `/owner/organizations/${organizationId}`
  );
  return data;
}

/**
 * Update an organization's profile (branding, contact, regulatory fields).
 * Tenant scope is derived server-side from the JWT; only the org id is sent.
 * Backend endpoint: PATCH /owner/organizations/:id
 */
export async function updateOwnerOrganization(
  organizationId: string,
  input: UpdateOrganizationInput
): Promise<Organization> {
  const { data } = await backendApi.patch<Organization>(
    `/owner/organizations/${organizationId}`,
    input
  );
  return data;
}

/**
 * Fetch all schools in an organization (basic list, no stats).
 * Backend endpoint: GET /owner/organizations/:id/schools (exists)
 */
export async function fetchOrganizationSchools(
  organizationId: string
): Promise<OrganizationSchool[]> {
  const { data } = await backendApi.get<OrganizationSchool[]>(
    `/owner/organizations/${organizationId}/schools`
  );
  return data;
}

/**
 * Fetch owner org via roles (compatibility shim).
 * Wraps fetchOwnerOrganization for legacy callers.
 */
export async function fetchOwnerOrgViaRoles(): Promise<OwnerOrgViaRoles | null> {
  const org = await fetchOwnerOrganization();
  if (!org) return null;
  return {
    school_id: null,
    organizations: { name: org.name },
  };
}
