/**
 * Role Context Service
 * DEPRECATED: role_context table and get_effective_roles RPC do not exist in database
 * This file is kept for backwards compatibility but should not be used
 */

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
 * @deprecated - role_context table does not exist in database
 */
export async function getEffectiveRoles(
  _userId: string,
  _atTime?: string
): Promise<RoleContext[]> {
  console.warn('getEffectiveRoles: role_context table does not exist');
  return [];
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function getUserRoleContexts(_userId: string): Promise<RoleContext[]> {
  console.warn('getUserRoleContexts: role_context table does not exist');
  return [];
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function createRoleContext(
  _roleData: CreateRoleContextData
): Promise<{ success: boolean; roleContext?: RoleContext; error?: string }> {
  return { success: false, error: 'role_context table does not exist in database' };
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function updateRoleContext(
  _roleContextId: string,
  _updates: Partial<CreateRoleContextData>
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'role_context table does not exist in database' };
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function endRoleContext(
  _roleContextId: string,
  _endDate?: string
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'role_context table does not exist in database' };
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function deleteRoleContext(
  _roleContextId: string
): Promise<{ success: boolean; error?: string }> {
  return { success: false, error: 'role_context table does not exist in database' };
}

/**
 * @deprecated - role_context table does not exist in database
 */
export async function listTenantRoleContexts(): Promise<RoleContext[]> {
  console.warn('listTenantRoleContexts: role_context table does not exist');
  return [];
}
