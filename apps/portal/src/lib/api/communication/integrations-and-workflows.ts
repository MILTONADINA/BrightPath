/**
 * Communication API — Integration Status, Automation Workflows, Recipients, Sandbox
 */

import { backendApi } from '../backendApi';

// ============================================================================
// BROADCAST RECIPIENT COUNTS
// ============================================================================

export interface BroadcastRecipientCounts {
  all: number;
  all_parents: number;
  all_staff: number;
  all_students: number;
}

export async function fetchBroadcastRecipientCounts(_tenantId?: string): Promise<BroadcastRecipientCounts> {
  const { data } = await backendApi.get<BroadcastRecipientCounts>('/communication/broadcast/recipient-counts');
  return data;
}

// ============================================================================
// INTEGRATION STATUS CHECKS
// ============================================================================

export async function checkMpesaConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/mpesa/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

export async function checkSmsConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/sms/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

export async function checkWhatsappConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/whatsapp/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

export async function checkAirtelConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/airtel/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

export async function checkMtnConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/mtn/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

// ============================================================================
// AUTOMATION WORKFLOWS
// ============================================================================

export interface AutomationWorkflow {
  id: string;
  tenant_id: string;
  name: string;
  description?: string;
  trigger_type: 'event' | 'schedule' | 'manual';
  trigger_config: Record<string, unknown>;
  actions: Array<{ type: string; config: Record<string, unknown> }>;
  is_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkflowExecution {
  id: string;
  workflow_id: string;
  status: 'pending' | 'running' | 'completed' | 'failed';
  triggered_at: string;
  completed_at?: string;
  result?: Record<string, unknown>;
  error?: string;
}

export async function fetchAutomationWorkflows(): Promise<AutomationWorkflow[]> {
  const { data } = await backendApi.get<AutomationWorkflow[]>('/communication/workflows');
  return data;
}

export async function createAutomationWorkflow(
  workflow: Omit<AutomationWorkflow, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>
): Promise<AutomationWorkflow> {
  const { data } = await backendApi.post<AutomationWorkflow>('/communication/workflows', workflow);
  return data;
}

export async function updateAutomationWorkflow(
  workflowId: string,
  updates: Partial<AutomationWorkflow>
): Promise<AutomationWorkflow> {
  const { data } = await backendApi.patch<AutomationWorkflow>(
    `/communication/workflows/${workflowId}`,
    updates
  );
  return data;
}

export async function toggleAutomationWorkflow(
  workflowId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(`/communication/workflows/${workflowId}/toggle`, { enabled });
}

export async function deleteAutomationWorkflow(workflowId: string): Promise<void> {
  await backendApi.delete(`/communication/workflows/${workflowId}`);
}

export async function fetchWorkflowExecutions(
  workflowId: string,
  limit = 50
): Promise<WorkflowExecution[]> {
  const { data } = await backendApi.get<WorkflowExecution[]>(
    `/communication/workflows/${workflowId}/executions`,
    { params: { limit } }
  );
  return data;
}

// ============================================================================
// RECIPIENT RESOLUTION HELPERS
// ============================================================================

export async function fetchClassEnrollmentIds(classId: string): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(`/communication/recipients/class/${classId}`);
  return data;
}

export async function fetchDepartmentStaffIds(departmentId: string): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(`/communication/recipients/department/${departmentId}`);
  return data;
}

export async function fetchProfilePhoneNumbers(
  profileIds: string[]
): Promise<Array<{ id: string; phone: string }>> {
  const { data } = await backendApi.post<Array<{ id: string; phone: string }>>(
    '/communication/recipients/phones',
    { profileIds }
  );
  return data;
}

export async function createBulkNotificationRecords(
  notifications: Array<Record<string, unknown>>
): Promise<Array<{ id: string }>> {
  const { data } = await backendApi.post<Array<{ id: string }>>(
    '/communication/notifications/bulk',
    { notifications }
  );
  return data;
}

export async function updateNotificationStatuses(
  ids: string[],
  statusData: Record<string, unknown>
): Promise<void> {
  await backendApi.post('/communication/notifications/update-statuses', { ids, statusData });
}

// ============================================================================
// RECIPIENTS LIST
// ============================================================================

export interface RecipientListItem {
  id: string;
  name: string;
  type: 'student' | 'parent' | 'staff';
  class?: string;
  student?: string;
  role?: string;
  phone: string;
  email: string;
  status: 'active' | 'inactive';
}

export async function fetchAllRecipients(filterType?: string): Promise<RecipientListItem[]> {
  const { data } = await backendApi.get<RecipientListItem[]>('/communication/recipients', {
    params: { filterType },
  });
  return data;
}

// ============================================================================
// DELIVERY TRACKING EXTENDED
// ============================================================================

export async function fetchBroadcastLogById(id: string): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get(`/communication/broadcasts/${id}`);
  return data;
}

export async function fetchMessageDeliveryRecipients(
  messageId: string,
  channel: string
): Promise<Array<{
  id: string;
  recipient_id: string;
  recipient_name: string;
  recipient_phone?: string;
  status: string;
  sent_at: string | null;
  delivered_at: string | null;
  read_at: string | null;
  error_message: string | null;
  metadata?: Record<string, unknown>;
}>> {
  const { data } = await backendApi.get(`/communication/delivery/${messageId}/recipients`, {
    params: { channel },
  });
  return data;
}

export async function retryFailedDelivery(notificationId: string): Promise<void> {
  await backendApi.post(`/communication/delivery/${notificationId}/retry`);
}

// ============================================================================
// TENANT SETTINGS HELPERS
// ============================================================================

export async function fetchTenantInstitutionLevel(): Promise<string> {
  const { data } = await backendApi.get<{ institution_level: string }>(
    '/communication/tenant/institution-level'
  );
  return data.institution_level;
}

export async function fetchSandboxSettings(): Promise<{
  communication_sandbox_mode: boolean;
  sandbox_approved_by: string | null;
  sandbox_approved_at: string | null;
}> {
  // GATED: communication "sandbox mode" has no backend model/column and no
  // product surface — it was a dev-only probe. Return a safe default (sandbox
  // off) instead of calling a non-existent endpoint. If sandbox gating is ever
  // productised it needs a tenant settings column + a guarded migration.
  return {
    communication_sandbox_mode: false,
    sandbox_approved_by: null,
    sandbox_approved_at: null,
  };
}

export async function updateSandboxMode(_enabled: boolean): Promise<void> {
  // GATED: no backend sandbox model/column (see fetchSandboxSettings). No-op so
  // the toggle does not 404. Restore when a real settings column exists.
  return;
}
