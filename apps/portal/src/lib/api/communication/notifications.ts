/**
 * Communication API — Notifications.
 *
 * Split out of messaging.ts to stay inside the portal's 300-line file cap.
 */

import { backendApi } from '../backendApi';

export type NotificationType =
  | 'info'
  | 'success'
  | 'warning'
  | 'error'
  | 'announcement'
  | 'payment'
  | 'grade'
  | 'attendance';

/**
 * One row of GET /communication/notifications, decoded. The endpoint publishes
 * no `link_url` and no read TIMESTAMP, so neither is declared here: declaring
 * fields no server code writes is INV-CONTRACT-004's falsifier, and
 * synthesising a `read_at` from the `read` boolean would invent a time the
 * system does not have.
 */
export interface Notification {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  is_read: boolean;
  created_at: string;
}

/**
 * The published response, CommNotificationListDto in backend/openapi.json.
 * Declared here because the shared projection carries operations, not DTO types.
 */
interface NotificationListResponse {
  data: {
    id: string;
    title: string;
    message: string;
    type: NotificationType;
    read: boolean;
    createdAt: string;
  }[];
  meta: { total: number; limit: number; hasMore: boolean; nextCursor: string | null };
}

export async function fetchNotifications(userId: string, limit = 50): Promise<Notification[]> {
  // The controller binds no @Query DTO, so `userId`/`limit` are ignored: the
  // recipient comes from the JWT and the service caps the list at 50 rows. They
  // are kept out of the request rather than sent as a promise the endpoint
  // cannot keep; honouring `limit` needs a backend query DTO first.
  void userId;
  void limit;
  const { data: page } = await backendApi.get<NotificationListResponse>(
    '/communication/notifications',
  );
  return page.data.map((row) => ({
    id: row.id,
    title: row.title,
    message: row.message,
    type: row.type,
    is_read: row.read,
    created_at: row.createdAt,
  }));
}

export async function markNotificationRead(id: string): Promise<void> {
  await backendApi.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(userId: string): Promise<void> {
  await backendApi.post('/notifications/read-all', { userId });
}

export async function getUnreadNotificationCount(userId: string): Promise<number> {
  // Backend exposes this at /notifications/unread-count (user derived from JWT).
  const { data } = await backendApi.get<{ count: number }>(
    '/notifications/unread-count',
    { params: { userId } }
  );
  return Number(data?.count) || 0;
}
