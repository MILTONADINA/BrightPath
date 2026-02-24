/**
 * Communication API Service
 *
 * Handles messaging, announcements, notifications, and broadcast operations.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';
import type { CommunicationWithDetails } from "@/types/communication";

// ============================================================================
// TYPES
// ============================================================================

export interface Message {
  id: string;
  tenant_id: string;
  sender_id: string;
  subject: string;
  body: string;
  parent_message_id?: string | null;
  sent_at: string;
  created_at: string;
}

export interface MessageRecipient {
  id: string;
  message_id: string;
  recipient_id: string;
  read_at?: string | null;
  deleted_at?: string | null;
  created_at: string;
}

export interface Announcement {
  id: string;
  tenant_id: string;
  title: string;
  content: string;
  author_id: string;
  target_audience:
    | 'all'
    | 'all_parents'
    | 'all_staff'
    | 'all_students'
    | 'specific_grade'
    | 'specific_class'
    | 'custom';
  target_grade_id?: string | null;
  target_class_id?: string | null;
  priority: 'low' | 'normal' | 'high' | 'urgent';
  publish_at: string;
  expires_at?: string | null;
  is_published: boolean;
  channels: string[];
  created_at: string;
  updated_at: string;
}

export interface Notification {
  id: string;
  tenant_id?: string | null;
  user_id: string;
  title: string;
  message: string;
  type:
    | 'info'
    | 'success'
    | 'warning'
    | 'error'
    | 'announcement'
    | 'payment'
    | 'grade'
    | 'attendance';
  link_url?: string | null;
  read_at?: string | null;
  created_at: string;
}

export interface SendMessageInput {
  recipient_ids: string[];
  subject: string;
  body: string;
  parent_message_id?: string;
}

export interface CreateAnnouncementInput {
  title: string;
  content: string;
  target_audience: Announcement['target_audience'];
  target_grade_id?: string;
  target_class_id?: string;
  priority?: Announcement['priority'];
  publish_at?: string;
  expires_at?: string;
  channels?: string[];
}

// ============================================================================
// MESSAGING
// ============================================================================

/**
 * Send a message to multiple recipients
 */
export async function sendMessage(input: SendMessageInput, _senderId?: string) {
  const { data } = await backendApi.post<{ message: Message; recipients: MessageRecipient[] }>(
    '/communication/messages',
    input
  );
  return data;
}

/**
 * Fetch inbox messages for a user
 */
export async function fetchInbox(userId: string, limit = 50) {
  const { data } = await backendApi.get('/communication/messages/inbox', {
    params: { userId, limit },
  });
  return data;
}

/**
 * Fetch sent messages by a user
 */
export async function fetchSentMessages(userId: string, limit = 50) {
  const { data } = await backendApi.get('/communication/messages/sent', {
    params: { userId, limit },
  });
  return data;
}

/**
 * Mark message as read
 */
export async function markMessageRead(recipientRecordId: string): Promise<void> {
  await backendApi.post(`/communication/messages/${recipientRecordId}/read`);
}

/**
 * Delete message (soft delete)
 */
export async function deleteMessage(recipientRecordId: string): Promise<void> {
  await backendApi.delete(`/communication/messages/${recipientRecordId}`);
}

// ============================================================================
// ANNOUNCEMENTS
// ============================================================================

/**
 * Create announcement
 */
export async function createAnnouncement(
  input: CreateAnnouncementInput,
  _authorId?: string
): Promise<Announcement> {
  const { data } = await backendApi.post<Announcement>('/communication/announcements', input);
  return data;
}

/**
 * Fetch announcements
 */
export async function fetchAnnouncements(
  params: {
    targetAudience?: string[];
    isPublished?: boolean;
    limit?: number;
  } = {}
): Promise<Announcement[]> {
  const { data } = await backendApi.get<Announcement[]>('/communication/announcements', {
    params: {
      targetAudience: params.targetAudience?.join(','),
      isPublished: params.isPublished,
      limit: params.limit,
    },
  });
  return data;
}

/**
 * Update announcement
 */
export async function updateAnnouncement(
  id: string,
  input: Partial<CreateAnnouncementInput>
): Promise<Announcement> {
  const { data } = await backendApi.patch<Announcement>(
    `/communication/announcements/${id}`,
    input
  );
  return data;
}

/**
 * Delete announcement
 */
export async function deleteAnnouncement(id: string): Promise<void> {
  await backendApi.delete(`/communication/announcements/${id}`);
}

// ============================================================================
// NOTIFICATIONS
// ============================================================================

/**
 * Fetch user notifications
 */
export async function fetchNotifications(userId: string, limit = 50): Promise<Notification[]> {
  const { data } = await backendApi.get<Notification[]>('/communication/notifications', {
    params: { userId, limit },
  });
  return data;
}

/**
 * Mark notification as read
 */
export async function markNotificationRead(id: string): Promise<void> {
  await backendApi.post(`/communication/notifications/${id}/read`);
}

/**
 * Mark all notifications as read
 */
export async function markAllNotificationsRead(userId: string): Promise<void> {
  await backendApi.post('/communication/notifications/read-all', { userId });
}

/**
 * Create notification
 */
export async function createNotification(
  input: Omit<Notification, 'id' | 'created_at'>
): Promise<Notification> {
  const { data } = await backendApi.post<Notification>('/communication/notifications', input);
  return data;
}

/**
 * Get unread notification count
 */
export async function getUnreadNotificationCount(userId: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>(
    '/communication/notifications/unread-count',
    { params: { userId } }
  );
  return data.count;
}

// ============================================================================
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
// INTEGRATION STATUS CHECKS
// ============================================================================

/**
 * Check if M-Pesa is configured for the tenant.
 */
export async function checkMpesaConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/mpesa/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

/**
 * Check if SMS is configured for the tenant.
 */
export async function checkSmsConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/sms/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

/**
 * Check if WhatsApp is configured for the tenant.
 */
export async function checkWhatsappConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/whatsapp/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

/**
 * Check if Airtel Money is configured for the tenant.
 */
export async function checkAirtelConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/airtel/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

/**
 * Check if MTN Money is configured for the tenant.
 */
export async function checkMtnConfigured(): Promise<boolean> {
  try {
    const { data } = await backendApi.get<{ configured: boolean }>('/integrations/mtn/status');
    return data?.configured ?? false;
  } catch {
    return false;
  }
}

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
// EXTENDED COMMUNICATION METHODS (For Frontend Hooks)
// ============================================================================

/**
 * Fetch tenant communications (Admin view)
 */
export async function fetchTenantCommunications(tenantId: string, limit: number = 20): Promise<CommunicationWithDetails[]> {
  const { data } = await backendApi.get<CommunicationWithDetails[]>('/communications', {
    params: { tenantId, limit },
  });
  return data;
}

/**
 * Create a new communication draft
 */
export async function createCommunicationDraft(payload: {
  type: string;
  subject?: string;
  body: string;
}): Promise<CommunicationWithDetails> {
  const { data } = await backendApi.post<CommunicationWithDetails>('/communications', payload);
  return data;
}

/**
 * Fetch recipients for communication selection
 */
export async function fetchCommunicationRecipients(
  type: 'students' | 'parents' | 'staff',
  schoolId: string
): Promise<Record<string, unknown>[]> {
  const { data } = await backendApi.get<Record<string, unknown>[]>(`/communications/recipients/${type}`, {
    params: { schoolId },
  });
  return data;
}

/**
 * Add recipients to an existing communication
 */
export async function addCommunicationRecipients(payload: {
  communicationId: string;
  recipients: Array<{ recipient_id: string; recipient_type: 'student' | 'parent' | 'staff' }>;
}) {
  const { data } = await backendApi.post('/communications/recipients', payload);
  return data;
}

/**
 * Send a specific communication
 */
export async function sendCommunicationById(id: string): Promise<{ id: string }> {
  const { data } = await backendApi.post<{ id: string }>(`/communications/${id}/send`);
  return data;
}

/**
 * Fetch unread messages for a parent
 */
export interface UnreadMessage {
  id: string;
  type: string;
  subject: string;
  body: string;
  created_at: string;
  sent_at: string;
  sender_name?: string;
  profiles?: { full_name: string };
}

export async function fetchUnreadParentMessages(parentProfileId: string): Promise<UnreadMessage[]> {
  const { data } = await backendApi.get<UnreadMessage[]>('/communications/messages/unread', {
    params: { parentProfileId },
  });
  return data;
}

/**
 * Fetch announcements specific to a student
 */
export interface StudentAnnouncement {
  id: string;
  subject: string;
  body: string;
  created_at: string;
  sent_at: string;
  sender_name?: string;
  profiles?: { full_name: string };
}

export async function fetchStudentAnnouncements(studentId: string): Promise<StudentAnnouncement[]> {
  const { data } = await backendApi.get<StudentAnnouncement[]>('/communications/announcements/student', {
    params: { studentId },
  });
  return data;
}

// ============================================================================
// BROADCAST BY RECIPIENT TYPE (ComposeMessageDialog)
// ============================================================================

/**
 * Send a broadcast message resolved by recipient type.
 * The backend resolves recipient IDs based on the type.
 */
export async function sendBroadcastByRecipientType(input: {
  subject: string;
  body: string;
  priority?: string;
  recipientType: string;
}): Promise<{ message: Record<string, unknown>; recipientCount: number }> {
  const { data } = await backendApi.post('/communication/messages/broadcast', input);
  return data;
}

// ============================================================================
// DELIVERY TRACKING EXTENDED
// ============================================================================

/**
 * Fetch a single broadcast log by ID
 */
export async function fetchBroadcastLogById(id: string): Promise<Record<string, unknown> | null> {
  const { data } = await backendApi.get(`/communication/broadcasts/${id}`);
  return data;
}

/**
 * Fetch delivery recipients for a message by channel
 */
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

/**
 * Retry a failed message delivery
 */
export async function retryFailedDelivery(notificationId: string): Promise<void> {
  await backendApi.post(`/communication/delivery/${notificationId}/retry`);
}

// ============================================================================
// RECIPIENT RESOLUTION HELPERS
// ============================================================================

/**
 * Fetch class enrollments (student profile IDs for a class)
 */
export async function fetchClassEnrollmentIds(classId: string): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(`/communication/recipients/class/${classId}`);
  return data;
}

/**
 * Fetch staff member IDs in a department
 */
export async function fetchDepartmentStaffIds(departmentId: string): Promise<string[]> {
  const { data } = await backendApi.get<string[]>(`/communication/recipients/department/${departmentId}`);
  return data;
}

/**
 * Fetch phone numbers for a list of profile IDs
 */
export async function fetchProfilePhoneNumbers(
  profileIds: string[]
): Promise<Array<{ id: string; phone: string }>> {
  const { data } = await backendApi.post<Array<{ id: string; phone: string }>>(
    '/communication/recipients/phones',
    { profileIds }
  );
  return data;
}

/**
 * Create bulk notification records (for WhatsApp/SMS tracking)
 */
export async function createBulkNotificationRecords(
  notifications: Array<Record<string, unknown>>
): Promise<Array<{ id: string }>> {
  const { data } = await backendApi.post<Array<{ id: string }>>(
    '/communication/notifications/bulk',
    { notifications }
  );
  return data;
}

/**
 * Update notification statuses in bulk
 */
export async function updateNotificationStatuses(
  ids: string[],
  statusData: Record<string, unknown>
): Promise<void> {
  await backendApi.post('/communication/notifications/update-statuses', { ids, statusData });
}

// ============================================================================
// RECIPIENTS LIST (RecipientsTab)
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

/**
 * Fetch all recipients for the communication recipients tab
 */
export async function fetchAllRecipients(filterType?: string): Promise<RecipientListItem[]> {
  const { data } = await backendApi.get<RecipientListItem[]>('/communication/recipients', {
    params: { filterType },
  });
  return data;
}

// ============================================================================
// MESSAGE STATS
// ============================================================================

export interface MessageStatsData {
  sent: number;
  received: number;
  unread: number;
  total: number;
}

/**
 * Fetch message statistics for the current user
 */
export async function fetchMessageStats(): Promise<MessageStatsData> {
  const { data } = await backendApi.get<MessageStatsData>('/communication/messages/stats');
  return data;
}

// ============================================================================
// TENANT SETTINGS HELPERS
// ============================================================================

/**
 * Fetch tenant institution level
 */
export async function fetchTenantInstitutionLevel(): Promise<string> {
  const { data } = await backendApi.get<{ institution_level: string }>(
    '/communication/tenant/institution-level'
  );
  return data.institution_level;
}

/**
 * Fetch tenant sandbox settings
 */
export async function fetchSandboxSettings(): Promise<{
  communication_sandbox_mode: boolean;
  sandbox_approved_by: string | null;
  sandbox_approved_at: string | null;
}> {
  const { data } = await backendApi.get('/communication/sandbox');
  return data;
}

/**
 * Update tenant sandbox mode
 */
export async function updateSandboxMode(enabled: boolean): Promise<void> {
  await backendApi.post('/communication/sandbox', { enabled });
}

// ============================================================================
// PARENT COMMUNICATION CENTER
// ============================================================================

export interface CommunicationMessage {
  id: string;
  type: 'sms' | 'email' | 'whatsapp' | 'push';
  content: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read' | 'failed' | 'pending';
  sender: string;
}

/**
 * Fetch communication messages for a student (parent view)
 */
export async function fetchStudentCommunicationMessages(
  studentId: string
): Promise<CommunicationMessage[]> {
  const { data } = await backendApi.get<CommunicationMessage[]>(
    `/communication/messages/student/${studentId}`
  );
  return data;
}

/**
 * Send a message from parent to school
 */
export async function sendParentToSchoolMessage(
  studentId: string,
  body: string
): Promise<void> {
  await backendApi.post('/communication/messages/parent-to-school', { studentId, body });
}
