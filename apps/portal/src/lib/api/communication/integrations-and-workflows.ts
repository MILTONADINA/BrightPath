/**
 * Communication API — Integration Status, Automation Workflows, Recipients, Sandbox
 */

import { readCanonicalMpesa } from '../mpesa-canonical-settings';
import { backendApi } from '../backendApi';
import { API_OPERATIONS } from '@brightpath/shared/api';

// ============================================================================
// BROADCAST RECIPIENT COUNTS
// ============================================================================

export interface BroadcastRecipientCounts {
  all: number;
  all_parents: number;
  all_staff: number;
  all_students: number;
}

export async function fetchBroadcastRecipientCounts(
  _tenantId?: string
): Promise<BroadcastRecipientCounts> {
  const { data } = await backendApi.get<BroadcastRecipientCounts>(
    at('CommunicationBroadcastsController_recipientCounts')
  );
  return data;
}

// ============================================================================
// INTEGRATION STATUS CHECKS
// ============================================================================

export async function checkMpesaConfigured(): Promise<boolean> {
  return !!(await readCanonicalMpesa())?.is_configured;
}

/** The generated path of one published operation, without the transport's /api/v1 prefix. */
const at = (operation: keyof typeof API_OPERATIONS, ...segments: string[]) =>
  segments.reduce<string>((path, segment) => path.replace(/\{[^}]+\}/, () => segment), API_OPERATIONS[operation].path.replace(/^\/api\/v1/, ''));

export async function checkSmsConfigured(): Promise<boolean> {
  const { data } = await backendApi.get<{ is_configured: boolean }>(at('SettingsIntegrationsController_findSmsSettings'));
  return data.is_configured;
}

export async function checkWhatsappConfigured(): Promise<boolean> {
  const { data } = await backendApi.get<{ is_configured: boolean }>(
    at('SettingsIntegrationsController_findWhatsappSettings')
  );
  return data.is_configured;
}

/** GET /integrations/provider/{provider} answers null when the provider is not configured. */
export async function checkAirtelConfigured(): Promise<boolean> {
  const { data } = await backendApi.get<{ is_active: boolean | null } | null>(at('IntegrationsManagementController_getByProvider', 'airtel'));
  return data?.is_active === true;
}

export async function checkMtnConfigured(): Promise<boolean> {
  const { data } = await backendApi.get<{ is_active: boolean | null } | null>(at('IntegrationsManagementController_getByProvider', 'mtn'));
  return data?.is_active === true;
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
  execution_count: number;
  last_executed_at: string | null;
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
  const { data } = await backendApi.get<AutomationWorkflow[]>(at('AutomationWorkflowsController_list'));
  return data;
}

export async function createAutomationWorkflow(
  workflow: Omit<
    AutomationWorkflow,
    'id' | 'tenant_id' | 'execution_count' | 'last_executed_at' | 'created_at' | 'updated_at'
  >
): Promise<AutomationWorkflow> {
  const { data } = await backendApi.post<AutomationWorkflow>(at('AutomationWorkflowsController_create'), workflow);
  return data;
}

export async function updateAutomationWorkflow(
  workflowId: string,
  updates: Partial<AutomationWorkflow>
): Promise<AutomationWorkflow> {
  const { data } = await backendApi.patch<AutomationWorkflow>(
    at('AutomationWorkflowsController_update', workflowId),
    updates
  );
  return data;
}

export async function toggleAutomationWorkflow(
  workflowId: string,
  enabled: boolean
): Promise<void> {
  await backendApi.post(at('AutomationWorkflowsController_toggle', workflowId), { enabled });
}

export async function deleteAutomationWorkflow(workflowId: string): Promise<void> {
  await backendApi.delete(at('AutomationWorkflowsController_remove', workflowId));
}

export async function fetchWorkflowExecutions(
  workflowId: string,
  limit = 50
): Promise<WorkflowExecution[]> {
  const { data } = await backendApi.get<WorkflowExecution[]>(
    at('AutomationWorkflowsController_listExecutions', workflowId),
    { params: { limit } }
  );
  return data;
}

// ============================================================================
// RECIPIENT RESOLUTION HELPERS
// ============================================================================
//
// GATED: the backend exposes ONLY GET /communications/recipients/:type
// (type in students|parents|staff) and POST /communications/recipients. There
// is NO route that resolves recipients by class or by department, and NO
// phone-by-profile-id lookup. The previous singular `/communication/recipients/
// class|department|phones` paths were never registered, so every call 404'd and
// was silently swallowed, leaving "Add Class Students" / "Add Department Staff"
// as dead controls. Until a backend group-resolution endpoint exists (it would
// need to join class_section_id / department_id, which the candidate lists do
// not currently carry), these helpers honest-degrade: they throw the sentinel
// below WITHOUT firing a guaranteed-404 request, and the compose UI disables the
// two group controls behind a tooltip rather than pretending to add recipients.

/**
 * Thrown by the class/department recipient-group helpers below. The compose
 * dialog treats it as "feature not yet available" and disables the control,
 * rather than surfacing it as an error.
 */
export const RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE =
  'Recipient resolution by class/department is not available — select recipients individually.';

export async function fetchClassEnrollmentIds(_classId: string): Promise<string[]> {
  // No backend route resolves a class's enrolled recipients (see GATED note).
  throw new Error(RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE);
}

export async function fetchDepartmentStaffIds(_departmentId: string): Promise<string[]> {
  // No backend route resolves a department's staff recipients (see GATED note).
  throw new Error(RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE);
}

export async function fetchProfilePhoneNumbers(
  _profileIds: string[]
): Promise<Array<{ id: string; phone: string }>> {
  // No backend phone-by-profile-id route exists (see GATED note). Throw instead
  // of firing a guaranteed-404 POST that would be silently swallowed.
  throw new Error(RECIPIENT_GROUP_RESOLUTION_UNAVAILABLE);
}

export async function createBulkNotificationRecords(
  _notifications: Array<Record<string, unknown>>
): Promise<Array<{ id: string }>> {
  // Recipient records and send authority belong to the durable server dispatch.
  // The legacy browser payload cannot be translated into a dispatch intent.
  throw new Error('Bulk notification creation is not available. Use an authorized server dispatch workflow.');
}

// ============================================================================
// RECIPIENTS LIST
// ============================================================================

export interface RecipientListItem {
  id: string;
  name: string;
  type: 'student' | 'parent' | 'staff';
  detail?: string;
}

export async function fetchAllRecipients(_filterType?: string): Promise<RecipientListItem[]> {
  // GATED: there is no singular `GET /communication/recipients` list route on the
  // backend (only the type-based `GET /communications/recipients/:type`, which
  // returns a different candidate shape without phone/email/status). The old call
  // 404'd and React Query rendered an empty table anyway. Return [] directly so
  // the Recipients tab degrades honestly without a guaranteed-404 request.
  return [];
}

// ============================================================================
// DELIVERY TRACKING EXTENDED
// ============================================================================

export async function fetchBroadcastLogById(id: string): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get(at('CommunicationDeliveryExtendedController_getBroadcast', id));
  return data;
}

export async function fetchMessageDeliveryRecipients(
  messageId: string,
  channel: string
): Promise<
  Array<{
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
  }>
> {
  const { data } = await backendApi.get(at('CommunicationDeliveryExtendedController_listRecipients', messageId), {
    params: { channel },
  });
  return data;
}

// ============================================================================
// TENANT SETTINGS HELPERS
// ============================================================================

export async function fetchTenantInstitutionLevel(): Promise<string> {
  const { data } = await backendApi.get<{ institution_level: string }>(
    at('CommunicationSettingsController_getInstitutionLevel')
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
