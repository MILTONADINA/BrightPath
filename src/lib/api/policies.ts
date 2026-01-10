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

export interface PolicyTemplate extends PolicyTemplateInput {
  id: string;
  tenant_id: string;
  created_by: string;
  created_at: string;
  updated_at: string;
}

// ============================================================================
// POLICY TEMPLATES
// ============================================================================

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
 * Fetch policy templates.
 */
export async function fetchPolicyTemplates(): Promise<PolicyTemplate[]> {
  const { data } = await backendApi.get<PolicyTemplate[]>('/admin/policies');
  return data;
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
