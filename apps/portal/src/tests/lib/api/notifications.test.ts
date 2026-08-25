/**
 * Tests for lib/api/notifications.ts
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockGet = vi.fn();
const mockPost = vi.fn();
const mockPatch = vi.fn();
const mockDelete = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => mockGet(...args),
    post: (...args: unknown[]) => mockPost(...args),
    patch: (...args: unknown[]) => mockPatch(...args),
    delete: (...args: unknown[]) => mockDelete(...args),
  },
}));

import {
  fetchNotifications,
  fetchNotificationPreview,
  fetchUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  deleteAllRead,
  createNotification,
  createBulkNotifications,
  fetchNotificationPreferences,
  updateNotificationPreferences,
  fetchSystemNotifications,
  markSystemNotificationAsRead,
  fetchSentNotifications,
  upsertNotificationTemplate,
  sendTestNotification,
  saveNotificationPreferences,
  deleteCommunication,
} from '@/lib/api/notifications';

describe('api/notifications', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGet.mockResolvedValue({ data: [] });
    mockPost.mockResolvedValue({ data: {} });
    mockPatch.mockResolvedValue({ data: {} });
    mockDelete.mockResolvedValue({ data: {} });
  });

  // ---- fetchNotifications ----

  it('fetchNotifications walks the stable cursor to return the complete history', async () => {
    mockGet
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'n1' }],
          meta: { hasMore: true, nextCursor: 'n1' },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [{ id: 'n2' }],
          meta: { hasMore: false, nextCursor: null },
        },
      });
    const result = await fetchNotifications();
    expect(mockGet).toHaveBeenNthCalledWith(1, '/notifications', {
      params: { limit: 100, after: undefined },
    });
    expect(mockGet).toHaveBeenNthCalledWith(2, '/notifications', {
      params: { limit: 100, after: 'n1' },
    });
    expect(result).toHaveLength(2);
  });

  it('fetchNotificationPreview keeps an explicitly bounded newest-only contract', async () => {
    mockGet.mockResolvedValue({ data: { data: [] } });
    await fetchNotificationPreview(5);
    expect(mockGet).toHaveBeenCalledWith('/notifications', { params: { limit: 5 } });
  });

  // R44-02: the backend GET /notifications emits CAMELCASE
  // { read, createdAt, title, message, channels, userId, tenantId } but the
  // portal consumers read snake_case is_read/created_at/subject/body/channel/
  // status. Without the boundary mapper those are all undefined and
  // `new Date(undefined)` (Invalid Date) throws a RangeError inside
  // formatDistanceToNow, crashing NotificationBadge/NotificationCenter.
  it('fetchNotifications maps the camelCase backend row into the snake_case superset', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'a3f5c2e1-1b2c-4d3e-8f9a-0b1c2d3e4f50',
          tenantId: 'b4e6d3f2-2c3d-4e5f-9a0b-1c2d3e4f5061',
          userId: 'c5f7e4a3-3d4e-4f60-8a1b-2c3d4e5f6072',
          title: 'Fee Reminder',
          message: 'Your term fee is due Friday',
          type: 'warning',
          channels: ['email', 'push'],
          data: { priority: 'high' },
          read: true,
          createdAt: '2026-06-14T08:30:00.000Z',
        },
      ],
    });

    const [n] = await fetchNotifications();

    // read -> is_read + derived status
    expect(n.is_read).toBe(true);
    expect(n.status).toBe('read');
    // createdAt -> created_at (a real date string, not undefined)
    expect(n.created_at).toBe('2026-06-14T08:30:00.000Z');
    expect(Number.isNaN(new Date(n.created_at).getTime())).toBe(false);
    // title -> subject ; message -> body
    expect(n.subject).toBe('Fee Reminder');
    expect(n.body).toBe('Your term fee is due Friday');
    // channels -> first channel; array preserved
    expect(n.channel).toBe('email');
    expect(n.channels).toEqual(['email', 'push']);
    // userId/tenantId -> snake_case ; data -> metadata
    expect(n.user_id).toBe('c5f7e4a3-3d4e-4f60-8a1b-2c3d4e5f6072');
    expect(n.tenant_id).toBe('b4e6d3f2-2c3d-4e5f-9a0b-1c2d3e4f5061');
    expect(n.metadata).toEqual({ priority: 'high' });
  });

  it('fetchNotifications derives status=pending for an unread row and defaults channel to push', async () => {
    mockGet.mockResolvedValue({
      data: [
        {
          id: 'd6a8f5b4-4e5f-4a71-9b2c-3d4e5f607183',
          title: 'Welcome',
          message: 'Hello',
          read: false,
          createdAt: '2026-06-14T09:00:00.000Z',
        },
      ],
    });

    const [n] = await fetchNotifications();

    expect(n.is_read).toBe(false);
    expect(n.status).toBe('pending');
    // no channels array supplied -> safe default, never undefined[0]
    expect(n.channel).toBe('push');
    expect(n.channels).toEqual([]);
  });

  it('fetchNotifications tolerates a row missing createdAt without producing undefined', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'e7b9a6c5-5f60-4b82-8c3d-4e5f60718294', title: 'X', message: 'Y' }],
    });

    const [n] = await fetchNotifications();

    // mapper falls back to '' (falsy) instead of undefined so the guarded
    // formatters in the consumers skip rather than `new Date(undefined)`.
    expect(n.created_at).toBe('');
    expect(n.channel).toBe('push');
  });

  // ---- fetchUnreadCount ----

  it('fetchUnreadCount returns count from /notifications/unread-count', async () => {
    mockGet.mockResolvedValue({ data: { count: 3 } });
    const result = await fetchUnreadCount();
    expect(mockGet).toHaveBeenCalledWith('/notifications/unread-count');
    expect(result).toBe(3);
  });

  // ---- markAsRead ----

  it('markAsRead posts to /notifications/:id/read', async () => {
    await markAsRead('notif1');
    expect(mockPost).toHaveBeenCalledWith('/notifications/notif1/read');
  });

  // ---- markAllAsRead ----

  it('markAllAsRead posts to /notifications/read-all', async () => {
    await markAllAsRead();
    expect(mockPost).toHaveBeenCalledWith('/notifications/read-all');
  });

  // ---- deleteNotification ----

  it('deleteNotification calls DELETE /notifications/:id', async () => {
    await deleteNotification('notif2');
    expect(mockDelete).toHaveBeenCalledWith('/notifications/notif2');
  });

  // ---- deleteAllRead ----

  it('deleteAllRead calls the literal DELETE /notifications/read-all route', async () => {
    await deleteAllRead();
    expect(mockDelete).toHaveBeenCalledWith('/notifications/read-all');
  });

  // ---- createNotification ----

  it('createNotification posts to /notifications and returns created notification', async () => {
    const payload = {
      user_id: 'u1',
      title: 'Fee Due',
      message: 'Your fee is due',
      type: 'warning' as const,
    };
    mockPost.mockResolvedValue({ data: { id: 'new-notif', ...payload } });
    const result = await createNotification(payload);
    expect(mockPost).toHaveBeenCalledWith('/notifications', payload);
    expect(result.id).toBe('new-notif');
  });

  // ---- createBulkNotifications ----

  it('createBulkNotifications posts array to /notifications/bulk', async () => {
    const notifications = [
      { user_id: 'u1', title: 'A', message: 'msgA', type: 'info' as const },
      { user_id: 'u2', title: 'B', message: 'msgB', type: 'info' as const },
    ];
    mockPost.mockResolvedValue({ data: [{ id: 'n1' }, { id: 'n2' }] });
    const result = await createBulkNotifications(notifications);
    expect(mockPost).toHaveBeenCalledWith('/notifications/bulk', { notifications });
    expect(result).toHaveLength(2);
  });

  // ---- fetchNotificationPreferences ----

  it('fetchNotificationPreferences maps the flat snake_case backend row to the nested shape', async () => {
    // Backend GET returns the flat notification_preferences row, not the nested
    // portal shape; the wrapper must normalize it.
    mockGet.mockResolvedValue({
      data: {
        email_enabled: true,
        sms_enabled: true,
        whatsapp_enabled: false,
        push_enabled: true,
        grade_notifications: true,
        fee_notifications: true,
        attendance_notifications: true,
        announcement_notifications: false,
      },
    });
    const result = await fetchNotificationPreferences();
    expect(mockGet).toHaveBeenCalledWith('/notifications/preferences');
    expect(result.sms).toBe(true);
    expect(result.categories.announcements).toBe(false);
  });

  it('fetchNotificationPreferences rejects on error instead of fabricating defaults', async () => {
    mockGet.mockRejectedValue(new Error('network error'));
    await expect(fetchNotificationPreferences()).rejects.toThrow('network error');
  });

  // ---- updateNotificationPreferences ----

  it('updateNotificationPreferences maps the nested shape to the flat snake_case DTO', async () => {
    const prefs = {
      email: false,
      sms: true,
      whatsapp: true,
      push: false,
      categories: { grades: false, fees: true, attendance: true, announcements: true },
    };
    await updateNotificationPreferences(prefs);
    // Backend UpdateNotificationPreferencesDto only whitelists flat snake_case
    // keys (forbidNonWhitelisted) — the nested camelCase body would 400.
    expect(mockPatch).toHaveBeenCalledWith('/notifications/preferences', {
      email_enabled: false,
      sms_enabled: true,
      whatsapp_enabled: true,
      push_enabled: false,
      grade_notifications: false,
      attendance_notifications: true,
      fee_notifications: true,
      announcement_notifications: true,
    });
  });

  // ---- fetchSystemNotifications ----

  it('fetchSystemNotifications calls GET /notifications/system', async () => {
    mockGet.mockResolvedValue({
      data: [{ id: 'sys1', title: 'Maintenance', notification_type: 'maintenance' }],
    });
    const result = await fetchSystemNotifications();
    expect(mockGet).toHaveBeenCalledWith('/notifications/system');
    expect(result[0].id).toBe('sys1');
  });

  // INV-TRUTH-001: NotificationsSystemController now wires this route. A
  // rejection must reach React Query's error path, never masquerade as [].
  it('fetchSystemNotifications propagates a backend rejection', async () => {
    const outage = new Error('system notifications unavailable');
    mockGet.mockRejectedValue(outage);

    await expect(fetchSystemNotifications()).rejects.toBe(outage);
  });

  // ---- markSystemNotificationAsRead ----

  it('markSystemNotificationAsRead posts to /notifications/system/:id/read', async () => {
    mockPost.mockResolvedValue({ data: { id: 'sys1', is_read: true } });
    const result = await markSystemNotificationAsRead('sys1');
    expect(mockPost).toHaveBeenCalledWith('/notifications/system/sys1/read');
    expect(result.is_read).toBe(true);
  });

  // INV-TRUTH-003: the read control must not report a successful no-op when
  // the now-wired write endpoint rejects.
  it('markSystemNotificationAsRead propagates a backend rejection', async () => {
    const outage = new Error('mark failed');
    mockPost.mockRejectedValue(outage);

    await expect(markSystemNotificationAsRead('sys1')).rejects.toBe(outage);
  });

  // ---- fetchSentNotifications ----

  it('fetchSentNotifications calls GET /notifications/sent with senderId', async () => {
    mockGet.mockResolvedValue({ data: [{ id: 'sent1' }] });
    const result = await fetchSentNotifications('sender1');
    expect(mockGet).toHaveBeenCalledWith('/notifications/sent', {
      params: { senderId: 'sender1' },
    });
    expect(result).toHaveLength(1);
  });

  it('fetchSentNotifications returns empty array when senderId is empty', async () => {
    const result = await fetchSentNotifications('');
    expect(mockGet).not.toHaveBeenCalled();
    expect(result).toEqual([]);
  });

  // ---- upsertNotificationTemplate ----

  it('upsertNotificationTemplate posts to /notifications/templates', async () => {
    const template = {
      name: 'fee-reminder',
      channel: 'email',
      subject: 'Fee Due',
      body: 'Pay now',
    };
    await upsertNotificationTemplate(template);
    expect(mockPost).toHaveBeenCalledWith('/notifications/templates', template);
  });

  // ---- sendTestNotification ----

  it('sendTestNotification posts to /notifications/test', async () => {
    const input = { channel: 'email', subject: 'Test', body: 'Testing 1-2-3' };
    await sendTestNotification(input);
    expect(mockPost).toHaveBeenCalledWith('/notifications/test', input);
  });

  // ---- saveNotificationPreferences ----

  it('saveNotificationPreferences posts to /notifications/preferences', async () => {
    const prefs = { email: true, push: false };
    await saveNotificationPreferences(prefs);
    expect(mockPost).toHaveBeenCalledWith('/notifications/preferences', prefs);
  });

  // ---- deleteCommunication ----

  it('deleteCommunication calls DELETE /communications/:id (not /notifications)', async () => {
    await deleteCommunication('comm1');
    expect(mockDelete).toHaveBeenCalledWith('/communications/comm1');
  });
});
