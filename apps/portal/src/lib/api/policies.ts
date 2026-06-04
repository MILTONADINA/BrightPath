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
 *
 * Backed by GET /platform/policies (platform.controller.ts). The backend
 * derives the org/tenant scope from the JWT, so organizationId is only used
 * to scope the client-side query cache, not sent as a server filter.
 */
export async function fetchPolicyTemplates(
  organizationId?: string
): Promise<PolicyTemplate[]> {
  const params = organizationId ? { organizationId } : {};
  const { data } = await backendApi.get<PolicyTemplate[]>('/platform/policies', { params });
  return data;
}

/**
 * Create a policy template (POST /platform/policies).
 */
export async function createPolicyTemplate(
  data: PolicyTemplateInput
): Promise<PolicyTemplate> {
  const { data: result } = await backendApi.post<PolicyTemplate>(
    '/platform/policies',
    data
  );
  return result;
}

/**
 * Update a policy template (PATCH /platform/policies/:id).
 */
export async function updatePolicyTemplate(
  id: string,
  data: Partial<PolicyTemplateInput>
): Promise<PolicyTemplate> {
  const { data: result } = await backendApi.patch<PolicyTemplate>(
    `/platform/policies/${id}`,
    data
  );
  return result;
}

/**
 * Delete a policy template (DELETE /platform/policies/:id).
 */
export async function deletePolicyTemplate(id: string): Promise<void> {
  await backendApi.delete(`/platform/policies/${id}`);
}

/**
 * Distribute a policy template to multiple tenants.
 *
 * The backend does not implement a distribution endpoint, so this throws
 * instead of firing a guaranteed-404 request. Callers surface the message
 * to the user. Re-enable once a real /platform/policies/distribute (or
 * equivalent) route exists.
 */
export async function distributePolicyTemplate(
  _input: PolicyDistributionInput
): Promise<void> {
  throw new Error('Policy distribution is not available yet.');
}
