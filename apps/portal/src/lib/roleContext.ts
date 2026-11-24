/**
 * Role Context Service - Backend-First Architecture
 * Phase 2.1: Multi-role support with department/title context
 */

import { backendApi } from "@/lib/api/backendApi";
import { withStepUp } from "@/lib/web-session/step-up-broker";
import { invalidateSessionRoles } from "@/lib/auth/session-roles";

export interface RoleContext {
  id: string;
  user_id: string;
  tenant_id: string;
  role: string;
  department_id?: string;
  title?: string;
  is_acting: boolean;
  effective_from: string;
  effective_to?: string;
  reports_to?: string;
  created_at: string;
  updated_at: string;
}

export interface RoleContextPage {
  items: RoleContext[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface CreateRoleContextData {
  user_id: string;
  role: string;
  organization_id?: string;
  department_id?: string;
  title?: string;
  is_acting?: boolean;
  effective_from?: string;
  effective_to?: string;
  reports_to?: string;
}

/**
 * Get effective roles for a user
 */
export async function getEffectiveRoles(
  userId: string,
  atTime?: string
): Promise<RoleContext[]> {
  const { data } = await backendApi.get<RoleContext[]>(`/auth/roles/${userId}/effective`, {
    params: { atTime: atTime || new Date().toISOString() }
  });
  return data || [];
}

/**
 * Get all role contexts for a user
 */
export async function getUserRoleContexts(userId: string): Promise<RoleContext[]> {
  const { data } = await backendApi.get<RoleContext[]>(`/auth/roles/${userId}/contexts`);
  return data || [];
}

/**
 * Create a new role context
 */
export async function createRoleContext(
  roleData: CreateRoleContextData
): Promise<{ success: boolean; roleContext?: RoleContext; error?: string }> {
  try {
    const { data } = await withStepUp('ROLE_GRANT', () => backendApi.post<RoleContext>('/auth/roles/contexts', roleData));
    // A role grant changed authority: the session's shared roles read is stale.
    invalidateSessionRoles();
    return { success: true, roleContext: data };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Create role context error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * Update a role context
 */
export async function updateRoleContext(
  roleContextId: string,
  updates: Partial<CreateRoleContextData>
): Promise<{ success: boolean; error?: string }> {
  try {
    await withStepUp('ROLE_GRANT', () => backendApi.patch(`/auth/roles/contexts/${roleContextId}`, updates));
    invalidateSessionRoles();
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Update role context error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * End a role context (set effective_to)
 */
export async function endRoleContext(
  roleContextId: string,
  endDate?: string
): Promise<{ success: boolean; error?: string }> {
  return updateRoleContext(roleContextId, {
    effective_to: endDate || new Date().toISOString()
  });
}

/**
 * Delete a role context
 */
export async function deleteRoleContext(
  roleContextId: string
): Promise<{ success: boolean; error?: string }> {
  try {
    await withStepUp('ROLE_GRANT', () => backendApi.delete(`/auth/roles/contexts/${roleContextId}`));
    invalidateSessionRoles();
    return { success: true };
  } catch (error: unknown) {
    const { prodConsole } = await import("@/lib/production-logger");
    prodConsole.error('Delete role context error:', error);
    return { success: false, error: (error instanceof Error ? error.message : String(error)) };
  }
}

/**
 * List role contexts for tenant
 */
export async function listTenantRoleContexts(
  cursor?: string,
  take = 50,
): Promise<RoleContextPage> {
  const { data } = await backendApi.get<RoleContextPage>('/auth/roles/contexts', {
    params: { ...(cursor ? { cursor } : {}), take },
  });
  return data;
}
