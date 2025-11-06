/**
 * Role Context Service
 * Phase 2.1: Multi-role support with department/title context
 */

import { supabase } from "@/integrations/supabase/client.ts";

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

export interface CreateRoleContextData {
  user_id: string;
  role: string;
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
  const { data, error } = await (supabase as Record<string, unknown>).rpc('get_effective_roles', {
    p_user_id: userId,
    p_at_time: atTime || new Date().toISOString()
  });

  if (error) throw error;
  return data || [];
}

/**
 * Get all role contexts for a user
 */
export async function getUserRoleContexts(userId: string): Promise<RoleContext[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('role_context')
    .select('id, user_id, tenant_id, role, department_id, title, is_acting, effective_from, effective_to, reports_to, created_at, updated_at')
    .eq('user_id', userId)
    .order('effective_from', { ascending: false });

  if (error) throw error;
  return data || [];
}

/**
 * Create a new role context
 */
export async function createRoleContext(
  roleData: CreateRoleContextData
): Promise<{ success: boolean; roleContext?: RoleContext; error?: string }> {
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return { success: false, error: 'Not authenticated' };
    }

    // Get current user's tenant
    const { data: profile } = await (supabase as Record<string, unknown>)
      .from('profiles')
      .select('tenant_id')
      .eq('id', user.id)
      .single();

    if (!profile) {
      return { success: false, error: 'User profile not found' };
    }

    const { data, error } = await (supabase as Record<string, unknown>)
      .from('role_context')
      .insert({
        ...roleData,
        tenant_id: profile.tenant_id
      })
      .select()
      .single();

    if (error) throw error;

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
    const { error } = await (supabase as Record<string, unknown>)
      .from('role_context')
      .update(updates)
      .eq('id', roleContextId);

    if (error) throw error;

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
    const { error } = await (supabase as Record<string, unknown>)
      .from('role_context')
      .delete()
      .eq('id', roleContextId);

    if (error) throw error;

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
export async function listTenantRoleContexts(): Promise<RoleContext[]> {
  const { data, error } = await (supabase as Record<string, unknown>)
    .from('role_context')
    .select('id, user_id, tenant_id, role, department_id, title, is_acting, effective_from, effective_to, reports_to, created_at, updated_at')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
