/**
 * Policies API Service
 *
 * Handles policy template operations for organization owners.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================================================
// TYPES
// ============================================================================

export interface PolicyTemplateInput {
  organization_id: string;
  template_type: string;
  name: string;
  description: string;
  template_data: Record<string, unknown>;
}

export interface PolicyTemplate {
  id: string;
  organization_id: string;
  policy_type: string;
  policy_key: string;
  policy_value: unknown;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  // Legacy fields for backward compatibility
  template_type?: string;
  name?: string;
  description?: string;
  template_data?: Record<string, unknown>;
}

export interface PolicyDistributionInput {
  template_id: string;
  tenant_ids: string[];
}

// ============================================================================
// POLICY TEMPLATES
// ============================================================================

/**
 * Fetch policy templates for an organization.
 */
export async function fetchPolicyTemplates(
  organizationId?: string
): Promise<PolicyTemplate[]> {
  const params = organizationId ? { organizationId } : {};
  const { data } = await backendApi.get<PolicyTemplate[]>('/admin/policies', { params });
  return data;
}

/**
 * Create a policy template.
 */
export async function createPolicyTemplate(
  data: PolicyTemplateInput
): Promise<PolicyTemplate> {
  const { data: result } = await backendApi.post<PolicyTemplate>(
    '/admin/policies',
    data
  );
  return result;
}

/**
 * Update a policy template.
 */
export async function updatePolicyTemplate(
  id: string,
  data: Partial<PolicyTemplateInput>
): Promise<PolicyTemplate> {
  const { data: result } = await backendApi.patch<PolicyTemplate>(
    `/admin/policies/${id}`,
    data
  );
  return result;
}

/**
 * Delete a policy template.
 */
export async function deletePolicyTemplate(id: string): Promise<void> {
  await backendApi.delete(`/admin/policies/${id}`);
}

/**
 * Distribute a policy template to multiple tenants.
 */
export async function distributePolicyTemplate(
  input: PolicyDistributionInput
): Promise<void> {
  await backendApi.post('/admin/policies/distribute', input);
}
