/**
 * Notifications API Service
 *
 * Handles system notifications via NestJS backend.
 * All endpoints are authenticated via JWT - tenant context is derived from token.
 */

import { backendApi } from './backendApi';

// ============================================
// Types
// ============================================

/**
 * Notification — SUPERSET the portal consumers read. Backend GET /notifications
 * emits camelCase (read/createdAt/channels); fetchNotifications normalizes each
 * row via `mapNotification` into this snake_case shape. Unmapped, consumers see
 * undefined created_at and `new Date(undefined)` throws inside formatDistanceToNow.
 */
export interface Notification {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  subject: string;
  message: string;
  body: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'system';
  channels: string[];
  channel: string;
  is_read: boolean;
  status: 'read' | 'pending';
  action_url?: string;
  metadata?: Record<string, unknown>;
  data?: Record<string, unknown>;
  created_at: string;
}

type BackendNotificationRow = Partial<Notification> & {
  id: string;
  tenantId?: string;
  userId?: string;
  read?: boolean;
  createdAt?: string;
};

/**
 * Normalize one backend camelCase notification row into the snake_case superset
 * the consumers read. Backward-tolerant: accepts either casing for every field.
 */
function mapNotification(n: BackendNotificationRow): Notification {
  const title = n.title ?? n.subject ?? '';
  const message = n.message ?? n.body ?? '';
  const channels = Array.isArray(n.channels)
    ? n.channels
    : n.channel
      ? [n.channel]
      : [];
  const channel = channels[0] ?? n.channel ?? 'push';
  const isRead =
    n.read ?? n.is_read ?? (n.status ? n.status === 'read' : false);
  const metadata = n.data ?? n.metadata;
  return {
    id: n.id,
    tenant_id: n.tenantId ?? n.tenant_id ?? '',
    user_id: n.userId ?? n.user_id ?? '',
    title,
    subject: title,
    message,
    body: message,
    type: n.type ?? 'info',
    channels,
    channel,
    is_read: isRead,
    status: isRead ? 'read' : 'pending',
    action_url: n.action_url,
    metadata,
    data: metadata,
    created_at: n.createdAt ?? n.created_at ?? '',
  };
}

export interface NotificationPreferences {
  email: boolean;
  sms: boolean;
  whatsapp: boolean;
  push: boolean;
  categories: {
    grades: boolean;
    fees: boolean;
    attendance: boolean;
    announcements: boolean;
  };
}

export interface SystemNotification {
  id: string;
  tenant_id?: string;
  title: string;
  message: string;
  notification_type: 'info' | 'warning' | 'error' | 'maintenance';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  is_read: boolean;
  expires_at?: string;
  action_url?: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

// ============================================
// Default Values
// ============================================

const DEFAULT_PREFERENCES: NotificationPreferences = {
  email: true,
  sms: false,
  whatsapp: false,
  push: true,
  categories: {
    grades: true,
    fees: true,
    attendance: true,
    announcements: true,
  },
};

// ============================================
// Fetch Functions
// ============================================

export async function fetchNotifications(
  _userId?: string,
  limit = 20
): Promise<Notification[]> {
  const { data } = await backendApi.get<BackendNotificationRow[]>(
    '/notifications',
    { params: { limit } }
  );
  return (data ?? []).map(mapNotification);
}

export async function fetchUnreadCount(_userId?: string): Promise<number> {
  const { data } = await backendApi.get<{ count: number }>('/notifications/unread-count');
  return data.count;
}

// ============================================
// Mutation Functions
// ============================================

export async function markAsRead(notificationId: string): Promise<void> {
  await backendApi.post(`/notifications/${notificationId}/read`);
}

export async function markAllAsRead(): Promise<void> {
  await backendApi.post('/notifications/read-all');
}

export async function deleteNotification(notificationId: string): Promise<void> {
  await backendApi.delete(`/notifications/${notificationId}`);
}

export async function deleteAllRead(): Promise<void> {
  await backendApi.delete('/notifications/read');
}

/** Fields a caller supplies to create a notification (read aliases are derived). */
type CreateNotificationInput = Pick<
  Notification,
  'tenant_id' | 'user_id' | 'title' | 'message' | 'type'
> & { metadata?: Record<string, unknown> };

export async function createNotification(
  input: CreateNotificationInput
): Promise<Notification> {
  const { data } = await backendApi.post<BackendNotificationRow>(
    '/notifications',
    input
  );
  return mapNotification(data ?? { id: '' });
}

export async function createBulkNotifications(
  notifications: CreateNotificationInput[]
): Promise<Notification[]> {
  const { data } = await backendApi.post<BackendNotificationRow[]>(
    '/notifications/bulk',
    { notifications }
  );
  return (data ?? []).map(mapNotification);
}

// ============================================
// Notification Preferences
// ============================================

export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const { data } = await backendApi.get<NotificationPreferences>(
      '/notifications/preferences'
    );
    return data;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export async function updateNotificationPreferences(
  preferences: NotificationPreferences
): Promise<void> {
  await backendApi.patch('/notifications/preferences', preferences);
}

// ============================================
// System Notifications
// ============================================

export async function fetchSystemNotifications(): Promise<SystemNotification[]> {
  // GET /notifications/system is not yet built on the backend (no controller
  // registers a `system` route). Honest-degrade to an empty list so the
  // SystemNotificationsDashboard renders its existing "no notifications"
  // empty state instead of a permanent hard ErrorState. Mirrors
  // fetchNotificationPreferences degrading to DEFAULT_PREFERENCES.
  try {
    const { data } = await backendApi.get<SystemNotification[]>('/notifications/system');
    return data;
  } catch {
    return [];
  }
}

export async function markSystemNotificationAsRead(
  notificationId: string
): Promise<SystemNotification | null> {
  // Same unbuilt `/notifications/system` route family — degrade to a no-op
  // (return null) rather than throwing, so a read-mark click on the dashboard
  // doesn't surface a hard error for an endpoint that isn't wired yet.
  try {
    const { data } = await backendApi.post<SystemNotification>(
      `/notifications/system/${notificationId}/read`
    );
    return data;
  } catch {
    return null;
  }
}

// ============================================
// Sent Notifications
// ============================================

export async function fetchSentNotifications(senderId: string): Promise<Notification[]> {
  if (!senderId) return [];
  const { data } = await backendApi.get<Notification[]>('/notifications/sent', {
    params: { senderId },
  });
  return data;
}

// ============================================
// Notification Templates
// ============================================

export async function upsertNotificationTemplate(template: {
  name: string;
  channel: string;
  subject: string;
  body: string;
}): Promise<void> {
  await backendApi.post('/notifications/templates', template);
}

/**
 * Send a test notification (e.g. for email template testing)
 */
export async function sendTestNotification(input: {
  channel: string;
  subject: string;
  body: string;
}): Promise<void> {
  await backendApi.post('/notifications/test', input);
}

// ============================================
// Notification Preferences (Full Save)
// ============================================

export async function saveNotificationPreferences(
  preferences: Record<string, unknown>
): Promise<void> {
  await backendApi.post('/notifications/preferences', preferences);
}

/**
 * Delete a communication by ID — communications resource, NOT /notifications.
 */
export async function deleteCommunication(id: string): Promise<void> {
  await backendApi.delete(`/communications/${id}`);
}
