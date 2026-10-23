/**
 * Communication API — Settings, Permissions, Approvals, Broadcasts, Delivery, Templates
 */

import { backendApi } from '../backendApi';
import { fetchAllPendingMessageApprovals } from './list-pages';
import { isSchoolScopedRefusal } from './tenant-wide-refusal';

// COMMUNICATION SETTINGS & PERMISSIONS
// ============================================================================

export interface CommunicationSettings {
  id: string;
  tenant_id: string;
  sms_enabled: boolean;
  email_enabled: boolean;
  push_enabled: boolean;
  whatsapp_enabled: boolean;
  default_channel: string;
  require_approval: boolean;
  created_at: string;
  updated_at: string;
}

export interface CommunicationPermission {
  id: string;
  tenant_id: string;
  role: string;
  channel: string;
  can_send: boolean;
  can_broadcast: boolean;
  requires_approval: boolean;
  daily_limit?: number;
  created_at: string;
  updated_at: string;
}

/** Caller-only operational projection; never the administrative catalogue. */
export interface CommunicationOperationalPermission {
  role: string;
  channel: string;
  can_send: boolean;
  can_broadcast: boolean;
  requires_approval: boolean;
}

export async function fetchCommunicationSettings(
  _tenantId?: string
): Promise<CommunicationSettings | null> {
  try {
    const { data } = await backendApi.get<CommunicationSettings | null>('/communication/settings');
    return data;
  } catch (error) {
    // Tenant-wide endpoint (ADR-006): a school-scoped admin's deliberate refusal
    // degrades to "no settings"; any other 403 still surfaces.
    if (isSchoolScopedRefusal(error)) return null;
    throw error;
  }
}

export async function updateCommunicationSettings(
  _tenantId: string,
  settings: Partial<CommunicationSettings>
): Promise<CommunicationSettings> {
  const { data } = await backendApi.post<CommunicationSettings>(
    '/communication/settings',
    settings
  );
  return data;
}

// COMMUNICATIONS POLICIES (Admin → Communications Policies page)
// ============================================================================

export interface CommunicationPolicies {
  parents_can_message_teachers: boolean;
  parents_can_message_principal: boolean;
  teachers_can_message_parents: boolean;
  require_mass_message_approval: boolean;
  allow_cross_department: boolean;
  principal_can_broadcast: boolean;
  hod_can_broadcast_department: boolean;
}

const POLICY_DEFAULTS: CommunicationPolicies = {
  parents_can_message_teachers: true,
  parents_can_message_principal: true,
  teachers_can_message_parents: true,
  require_mass_message_approval: true,
  allow_cross_department: true,
  principal_can_broadcast: true,
  hod_can_broadcast_department: true,
};

export async function fetchCommunicationPolicies(): Promise<CommunicationPolicies> {
  const { data } = await backendApi.get<Partial<CommunicationPolicies> | null>(
    '/communication/settings'
  );
  return { ...POLICY_DEFAULTS, ...(data ?? {}) };
}

export async function updateCommunicationPolicies(
  policies: Partial<CommunicationPolicies>
): Promise<CommunicationPolicies> {
  const { data } = await backendApi.post<Partial<CommunicationPolicies>>(
    '/communication/settings',
    policies
  );
  return { ...POLICY_DEFAULTS, ...(data ?? {}) };
}

export async function fetchCommunicationPermissions(
  _tenantId?: string
): Promise<CommunicationPermission[]> {
  try {
    const { data } = await backendApi.get<CommunicationPermission[]>(
      '/communication/permissions'
    );
    return data;
  } catch (error) {
    // Same tenant-wide assertion as GET /communication/settings (ADR-006): a
    // school-scoped admin's deliberate refusal degrades to "no catalogue".
    if (isSchoolScopedRefusal(error)) return [];
    throw error;
  }
}

export async function updateCommunicationPermission(
  _tenantId: string,
  role: string,
  channel: string,
  permissions: Partial<{ can_send: boolean; can_broadcast: boolean; requires_approval: boolean }>
) {
  const { data } = await backendApi.post('/communication/permissions', {
    role,
    channel,
    ...permissions,
  });
  return data;
}

export async function fetchAllowedRecipients(): Promise<
  CommunicationOperationalPermission[]
> {
  const { data } = await backendApi.get<CommunicationOperationalPermission[]>(
    '/communication/allowed-recipients'
  );
  return data;
}

// ============================================================================
// MESSAGE APPROVALS
// ============================================================================

export interface MessageApproval {
  id: string;
  tenant_id: string;
  message_id: string;
  status: 'pending' | 'approved' | 'rejected';
  requested_by: string;
  reviewed_by?: string;
  reviewed_at?: string;
  rejection_reason?: string;
  created_at: string;
}

export async function fetchMessageApprovals(_tenantId?: string) {
  return fetchAllPendingMessageApprovals<MessageApproval>();
}

export async function approveOrRejectMessage(
  approvalId: string,
  status: 'approved' | 'rejected',
  rejectionReason?: string
) {
  const { data } = await backendApi.post(`/communication/approvals/${approvalId}/review`, {
    status,
    rejectionReason,
  });
  return data;
}

// ============================================================================
// BROADCAST LOGS
// ============================================================================

export interface BroadcastLog {
  id: string;
  tenant_id: string;
  organization_id: string | null;
  broadcast_type: 'single_tenant' | 'multi_tenant' | 'organization_wide';
  template_id: string | null;
  subject: string;
  content: string;
  channels: string[];
  recipient_count: number;
  sent_count: number;
  delivered_count: number;
  failed_count: number;
  initiated_by: string;
  approved_by: string | null;
  sent_at: string | null;
  created_at: string;
}

export async function fetchBroadcastLogs(_tenantId?: string): Promise<BroadcastLog[]> {
  const { data } = await backendApi.get<BroadcastLog[]>('/communication/broadcasts');
  return data;
}

export async function createBroadcastLog(
  broadcastData: {
    broadcastType: string;
    templateId?: string;
    subject: string;
    content: string;
    channels: string[];
    recipientCount: number;
    /**
     * Optional recipient audience for the backend dispatcher.
     * 'all' (default) targets every tenant member; 'role' targets the roles in
     * filterIds; 'individual' targets the explicit user ids in filterIds.
     */
    recipientType?: string;
    filterIds?: string[];
  },
  _tenantId?: string,
  _userId?: string
) {
  // The backend POST /communication/broadcasts binds CommCreateBroadcastDto,
  // which under the global ValidationPipe (whitelist + forbidNonWhitelisted)
  // accepts ONLY { message, recipient_type, filter_ids? }. The portal form
  // carries a richer shape (broadcastType/subject/content/channels/...), so we
  // translate it to the backend contract here, or every send 400s. The subject
  // is prepended to the message body so it is not lost (the broadcast delivers
  // as a single in-app notification with no separate subject field).
  const message = broadcastData.subject
    ? `${broadcastData.subject}\n\n${broadcastData.content}`
    : broadcastData.content;
  const body: { message: string; recipient_type: string; filter_ids?: string[] } = {
    message,
    recipient_type: broadcastData.recipientType ?? 'all',
  };
  if (broadcastData.filterIds && broadcastData.filterIds.length > 0) {
    body.filter_ids = broadcastData.filterIds;
  }
  const { data } = await backendApi.post('/communication/broadcasts', body);
  return data;
}

// ============================================================================
// DELIVERY TRACKING
// ============================================================================

export interface DeliveryStatus {
  id: string;
  messageId: string;
  channel: 'email' | 'sms' | 'whatsapp';
  status: 'sent' | 'delivered' | 'read' | 'failed';
  deliveredAt?: string;
  readAt?: string;
  errorMessage?: string;
}

export async function getDeliveryStatus(messageId: string): Promise<DeliveryStatus> {
  const { data } = await backendApi.get<DeliveryStatus>(
    `/communication/delivery/${messageId}`
  );
  return data;
}

// ============================================================================
// TEMPLATES (ONBOARDING)
// ============================================================================

export interface SetupTemplate {
  name: string;
  category: string;
  subject?: string;
  body: string;
  channel: string[];
  variables: string[];
  is_default?: boolean;
  is_active?: boolean;
  language?: string;
}

export interface SetupTemplatesInput {
  templates: SetupTemplate[];
}

export async function setupDefaultTemplates(input: SetupTemplatesInput) {
  const { data } = await backendApi.post('/communication/templates/defaults', input);
  return data;
}
