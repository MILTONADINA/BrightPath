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

export interface Notification {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error' | 'system';
  is_read: boolean;
  action_url?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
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
  const { data } = await backendApi.get<Notification[]>('/notifications', {
    params: { limit },
  });
  return data;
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

export async function createNotification(
  input: Omit<Notification, 'id' | 'created_at' | 'is_read'>
): Promise<Notification> {
  const { data } = await backendApi.post<Notification>('/notifications', input);
  return data;
}

export async function createBulkNotifications(
  notifications: Array<Omit<Notification, 'id' | 'created_at' | 'is_read'>>
): Promise<Notification[]> {
  const { data } = await backendApi.post<Notification[]>('/notifications/bulk', {
    notifications,
  });
  return data;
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
  const { data } = await backendApi.get<SystemNotification[]>('/notifications/system');
  return data;
}

export async function markSystemNotificationAsRead(
  notificationId: string
): Promise<SystemNotification> {
  const { data } = await backendApi.post<SystemNotification>(
    `/notifications/system/${notificationId}/read`
  );
  return data;
}

// ============================================
// Legacy Adapter Functions
// ============================================

import { supabase } from '@/integrations/supabase/client';

export async function fetchSentNotifications(senderId: string) {
  if (!senderId) return [];
  const { data, error } = await supabase
    .from("notifications")
    .select('*')
    .eq("sender_id", senderId)
    .order("created_at", { ascending: false })
    .limit(20);
    
  if (error) throw error;
  return data;
}
