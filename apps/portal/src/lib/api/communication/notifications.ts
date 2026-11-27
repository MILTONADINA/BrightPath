/**
 * Communication API — Notifications.
 *
 * Split out of messaging.ts to stay inside the portal's 300-line file cap.
 */

import { backendApi } from '../backendApi';

/** Unwrap a `{ data, meta }` page (the interceptor unwraps only { success, data }). */
function unwrapList<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  const inner = (payload as { data?: unknown } | null)?.data;
  return Array.isArray(inner) ? (inner as T[]) : [];
}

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
 * The shape GET /communication/notifications actually returns, decoded.
 * `notification-records.service.ts` maps rows to camelCase
 * `{ id, tenantId, userId, title, message, type, channels, data, read, createdAt }`
 * — it sends no `link_url` and no read TIMESTAMP, so neither is declared here.
 * Declaring fields no server code writes is INV-CONTRACT-004's falsifier, and
 * synthesising a `read_at` from the `read` boolean would invent a time the
 * system does not have.
 */
export interface Notification {
  id: string;
  tenant_id?: string | null;
  user_id: string;
  title: string;
  message: string;
  type: NotificationType;
  channels?: string[];
  data?: Record<string, unknown> | null;
  is_read: boolean;
  created_at: string;
}

/** Raw row as CommunicationBroadcastsController serves it (camelCase). */
interface BackendNotificationRow {
  id: string;
  tenantId?: string | null;
  userId?: string | null;
  title?: string | null;
  message?: string | null;
  type?: NotificationType | null;
  channels?: string[] | null;
  data?: Record<string, unknown> | null;
  read?: boolean;
  createdAt?: string | Date | null;
}

export async function fetchNotifications(userId: string, limit = 50): Promise<Notification[]> {
  // The controller binds no @Query DTO, so `userId`/`limit` are ignored: the
  // recipient comes from the JWT and the service caps the list at 50 rows. They
  // are kept out of the request rather than sent as a promise the endpoint
  // cannot keep; honouring `limit` needs a backend query DTO first.
  void userId;
  void limit;
  const { data } = await backendApi.get<BackendNotificationRow[]>(
    '/communication/notifications',
  );
  return unwrapList<BackendNotificationRow>(data).map((row) => ({
    id: row.id,
    tenant_id: row.tenantId ?? null,
    user_id: row.userId ?? '',
    title: row.title ?? '',
    message: row.message ?? '',
    type: row.type ?? 'info',
    channels: row.channels ?? undefined,
    data: row.data ?? null,
    is_read: row.read === true,
    created_at:
      row.createdAt instanceof Date
        ? row.createdAt.toISOString()
        : (row.createdAt ?? ''),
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
