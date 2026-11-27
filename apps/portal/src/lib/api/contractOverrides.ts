/**
 * Contract Overrides API Service
 *
 * Handles contract override operations for platform admins.
 * All endpoints are authenticated via JWT.
 */

import { backendApi } from './backendApi';
import { fetchAllPlatformTenantRows } from './platform/tenant-pages';

// ============================================================================
// TYPES
// ============================================================================

export interface ContractOverride {
  id: string;
  tenant_id: string;
  feature_key: string;
  override_value: number | null;
  is_enabled: boolean;
  reason: string | null;
  created_by: string;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  name: string;
}

export interface CreateContractOverrideInput {
  tenant_id: string;
  feature_key: string;
  is_enabled: boolean;
  override_value?: number | null;
  reason?: string | null;
  expires_at?: string | null;
}

// ============================================================================
// TENANTS
// ============================================================================

/**
 * Fetch all tenants for admin dropdown.
 */
export async function fetchTenantsForAdmin(): Promise<Tenant[]> {
  return fetchAllPlatformTenantRows<Tenant>();
}

// ============================================================================
// CONTRACT OVERRIDES
// ============================================================================

/**
 * Fetch contract overrides for a tenant.
 */
export async function fetchContractOverrides(
  tenantId: string
): Promise<ContractOverride[]> {
  const { data } = await backendApi.get<ContractOverride[]>(
    '/admin/contract-overrides',
    { params: { tenantId } }
  );
  return data;
}

/**
 * Create a contract override.
 */
export async function createContractOverride(
  input: CreateContractOverrideInput
): Promise<ContractOverride> {
  const { data } = await backendApi.post<ContractOverride>(
    '/admin/contract-overrides',
    input
  );
  return data;
}

/**
 * Update a contract override.
 *
 * The route is tenant-predicated (`tenantId` query), so the tenant is the one
 * on the override row being edited — never a caller-chosen one.
 */
export async function updateContractOverride(
  id: string,
  tenantId: string,
  input: Partial<CreateContractOverrideInput>
): Promise<ContractOverride> {
  const { data } = await backendApi.patch<ContractOverride>(
    `/admin/contract-overrides/${id}`,
    input,
    { params: { tenantId } }
  );
  return data;
}

/**
 * Delete a contract override. Same tenant predicate as the update: the row
 * being deleted names its own tenant.
 */
export async function deleteContractOverride(
  id: string,
  tenantId: string
): Promise<void> {
  await backendApi.delete(`/admin/contract-overrides/${id}`, {
    params: { tenantId },
  });
}
