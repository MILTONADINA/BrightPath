/**
 * Owner API — Plan Instances, Plan Templates, Audit Logs, Upgrade Requests, Principal Transfers
 */

import { backendApi } from '../backendApi';

// ============================================================================
// PLAN INSTANCES (owner-level)
// ============================================================================

export interface OwnerPlanInstance {
  id: string;
  tenant_id: string;
  plan_definition_id: string | null;
  status: string | null;
  started_at: string | null;
  expires_at: string | null;
  billing_cycle: string | null;
  next_billing_date: string | null;
  created_at: string | null;
  updated_at: string | null;
  tenant: { id: string; name: string; currency: string } | null;
  plan_definition: {
    id: string;
    name: string;
    monthly_price: string;
    yearly_price: string;
  } | null;
}

export async function fetchActivePlanInstances(): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { status: 'active' },
  });
  return data;
}

export async function fetchAllPlanInstances(limit = 100): Promise<OwnerPlanInstance[]> {
  const { data } = await backendApi.get<OwnerPlanInstance[]>('/owner/plan-instances', {
    params: { limit },
  });
  return data;
}

/**
 * A single overage-invoice line.
 *
 * `unit_price` and `amount` map to OverageInvoiceItemDto fields carrying
 * `@IsExactMoney`: the backend rejects a JSON number outright, so money leaves
 * the client as an exact decimal string (build it with `toExactMoneyString`).
 * `quantity` stays a number — it is `@IsNumber({ maxDecimalPlaces: 4 })`, not
 * money.
 */
export interface OverageInvoiceItemInput {
  description: string;
  quantity: number;
  unit_price: string;
  amount: string;
}

export async function generateOverageInvoice(params: {
  tenantId: string;
  items: OverageInvoiceItemInput[];
}): Promise<unknown> {
  const { data } = await backendApi.post('/owner/billing/overage-invoice', params);
  return data;
}

export async function generatePlanInvoice(params: {
  planInstanceId: string;
  billingPeriodStart: string;
  billingPeriodEnd: string;
}): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(
    '/owner/billing/generate-invoice',
    params
  );
  return data;
}

// ============================================================================
// TAX CONFIGURATION (subscription invoices)
// ============================================================================

export interface TaxConfig {
  enabled: boolean;
  type: 'vat' | 'sales' | 'gst' | 'custom';
  rate: number;
  includedInPrice: boolean;
  taxNumber: string;
  displayOnInvoice: boolean;
}

export async function fetchTaxConfig(): Promise<TaxConfig> {
  const { data } = await backendApi.get<TaxConfig>('/organization/tax-config');
  return data;
}

export async function saveTaxConfig(config: TaxConfig): Promise<TaxConfig> {
  const { data } = await backendApi.post<TaxConfig>('/organization/tax-config', config);
  return data;
}

// ============================================================================
// PLAN TEMPLATES
// ============================================================================

export interface PlanTemplateRow {
  id: string;
  name: string;
  status: string;
  pricing: Record<string, unknown>;
  features: Record<string, unknown>;
  parameters: Record<string, unknown>;
  version: number;
  created_at: string;
  updated_at: string;
}

interface PlanTemplatePage {
  items: PlanTemplateRow[];
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export async function fetchPlanTemplates(): Promise<PlanTemplateRow[]> {
  const templates: PlanTemplateRow[] = [];
  const seenCursors = new Set<string>();
  let cursor: string | undefined;
  do {
    const { data } = await backendApi.get<PlanTemplatePage>('/plan-templates', {
      params: { limit: 100, ...(cursor ? { cursor } : {}) },
    });
    templates.push(...data.items);
    if (!data.hasMore || !data.nextCursor) return templates;
    if (seenCursors.has(data.nextCursor)) {
      throw new Error('Plan template pagination returned a repeated cursor');
    }
    seenCursors.add(data.nextCursor);
    cursor = data.nextCursor;
  } while (cursor);
  return templates;
}

export interface UpdatePlanTemplateInput {
  name?: string;
  version?: number;
  status?: string;
  features?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  pricing?: Record<string, unknown>;
}

export async function updatePlanTemplate(
  id: string,
  input: UpdatePlanTemplateInput
): Promise<PlanTemplateRow> {
  const { data } = await backendApi.patch<PlanTemplateRow>(`/plan-templates/${id}`, input);
  return data;
}

export async function duplicatePlanTemplate(id: string): Promise<PlanTemplateRow> {
  const { data } = await backendApi.post<PlanTemplateRow>(`/plan-templates/${id}/duplicate`);
  return data;
}

export async function archivePlanTemplate(id: string): Promise<PlanTemplateRow> {
  return updatePlanTemplate(id, { status: 'archived' });
}

// ============================================================================
// AUDIT LOGS (owner-level)
// ============================================================================

export async function fetchOwnerAuditLogs(limit = 20): Promise<Array<{
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  user_id: string;
  tenant_id: string;
  metadata: Record<string, unknown>;
  created_at: string;
}>> {
  const { data } = await backendApi.get('/platform/audit-logs', {
    params: { limit },
  });
  return data;
}

// ============================================================================
// UPGRADE REQUESTS
// ============================================================================

export interface UpgradeRequest {
  id: string;
  status: string;
  reason: string | null;
  created_at: string;
  tenant?: { name: string } | null;
  requested_template?: { name: string } | null;
}

export async function fetchUpgradeRequests(): Promise<UpgradeRequest[]> {
  const { data } = await backendApi.get<UpgradeRequest[]>('/owner/upgrade-requests');
  return data;
}

export async function reviewUpgradeRequest(
  requestId: string,
  action: 'approve' | 'reject'
): Promise<void> {
  await backendApi.post(`/owner/upgrade-requests/${requestId}/review`, { action });
}

// ============================================================================
// PRINCIPAL TRANSFER REQUESTS (owner-level)
// ============================================================================

export async function fetchEligiblePrincipals(
  schoolId: string
): Promise<Array<{ id: string; full_name: string; email: string }>> {
  const { data } = await backendApi.get(`/owner/schools/${schoolId}/eligible-principals`);
  return data;
}

export async function requestPrincipalTransfer(params: {
  schoolId: string;
  currentPrincipalId?: string;
  requestedPrincipalId: string;
  reason?: string;
}): Promise<void> {
  await backendApi.post('/owner/principal-transfer-requests', params);
}

export interface OwnerTransferRequest {
  id: string;
  status: string;
  reason: string | null;
  effective_date: string | null;
  created_at: string | null;
  from_principal: { id: string; full_name: string; email: string } | null;
  to_principal: { id: string; full_name: string; email: string } | null;
}

export async function fetchOwnerTransferRequests(): Promise<
  OwnerTransferRequest[]
> {
  const { data } = await backendApi.get<OwnerTransferRequest[]>(
    '/owner/principal-transfer-requests',
  );
  return data;
}
