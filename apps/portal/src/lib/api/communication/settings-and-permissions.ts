/**
 * Communication API — Settings, Permissions, Approvals, Broadcasts, Delivery, Templates, WhatsApp, Webhooks
 */

import { backendApi } from '../backendApi';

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

export async function fetchCommunicationSettings(
  _tenantId?: string
): Promise<CommunicationSettings | null> {
  const { data } = await backendApi.get<CommunicationSettings | null>('/communication/settings');
  return data;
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

export async function fetchCommunicationPermissions(
  _tenantId?: string
): Promise<CommunicationPermission[]> {
  const { data } = await backendApi.get<CommunicationPermission[]>(
    '/communication/permissions'
  );
  return data;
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

export async function fetchAllowedRecipients(userId: string, _tenantId?: string) {
  const { data } = await backendApi.get('/communication/allowed-recipients', {
    params: { userId },
  });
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
  const { data } = await backendApi.get('/communication/approvals');
  return data;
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
  },
  _tenantId?: string,
  _userId?: string
) {
  const { data } = await backendApi.post('/communication/broadcasts', broadcastData);
  return data;
}

export async function updateBroadcastLog(
  id: string,
  _tenantId: string,
  updates: {
    sentCount?: number;
    deliveredCount?: number;
    failedCount?: number;
  }
): Promise<void> {
  await backendApi.patch(`/communication/broadcasts/${id}`, updates);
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

export async function updateDeliveryTracking(update: Partial<DeliveryStatus>) {
  const { data } = await backendApi.post('/communication/delivery/track', update);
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

// ============================================================================
// WHATSAPP
// ============================================================================

export interface SendWhatsAppParams {
  tenant_id: string;
  to: string | string[];
  message: string;
  notification_id?: string;
  media_url?: string;
}

export async function sendWhatsAppMessage(params: SendWhatsAppParams) {
  const { data } = await backendApi.post('/communication/whatsapp/send', params);
  return data;
}

// ============================================================================
// WEBHOOK ENDPOINTS
// ============================================================================

export interface WebhookEndpoint {
  id: string;
  tenant_id: string;
  name: string;
  url: string;
  secret?: string;
  events: string[];
  is_active: boolean;
  retry_config: {
    max_retries: number;
    backoff_multiplier: number;
  };
  created_at: string;
  updated_at: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_endpoint_id: string;
  event_type: string;
  payload: Record<string, unknown>;
  status: 'pending' | 'success' | 'failed' | 'retrying';
  response_code?: number;
  response_body?: string;
  attempts: number;
  next_retry_at?: string;
  created_at: string;
  delivered_at?: string;
}

export async function fetchWebhookEndpoints(): Promise<WebhookEndpoint[]> {
  const { data } = await backendApi.get<WebhookEndpoint[]>('/communication/webhooks');
  return data;
}

export async function createWebhookEndpoint(params: {
  name: string;
  url: string;
  events: string[];
  secret: string;
}): Promise<WebhookEndpoint> {
  const { data } = await backendApi.post<WebhookEndpoint>('/communication/webhooks', params);
  return data;
}

export async function updateWebhookEndpoint(
  id: string,
  updates: Partial<Omit<WebhookEndpoint, 'id' | 'tenant_id' | 'created_at' | 'updated_at'>>
): Promise<WebhookEndpoint> {
  const { data } = await backendApi.patch<WebhookEndpoint>(
    `/communication/webhooks/${id}`,
    updates
  );
  return data;
}

export async function deleteWebhookEndpoint(id: string): Promise<void> {
  await backendApi.delete(`/communication/webhooks/${id}`);
}

export async function fetchWebhookDeliveries(
  webhookId: string,
  limit = 50
): Promise<WebhookDelivery[]> {
  const { data } = await backendApi.get<WebhookDelivery[]>(
    `/communication/webhooks/${webhookId}/deliveries`,
    { params: { limit } }
  );
  return data;
}

export async function retryWebhookDelivery(deliveryId: string): Promise<WebhookDelivery> {
  const { data } = await backendApi.post<WebhookDelivery>(
    `/communication/webhooks/deliveries/${deliveryId}/retry`
  );
  return data;
}

// ============================================================================