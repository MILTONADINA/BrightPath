import type { NotificationService } from '../notifications/notification.service';
import type { CommNotificationListDto } from './dto/comm-notification-list.dto';

type NotificationPage = Awaited<
  ReturnType<NotificationService['getUserNotifications']>
>;

/**
 * Feature 53 FR-006: the explicit mapper for the notification list. Every field
 * is named and the service row is never spread, so a field the notifications
 * module adds (or already carries, such as tenant, user and metadata) stays
 * behind.
 */
export function toCommNotificationList(
  page: NotificationPage,
): CommNotificationListDto {
  return {
    data: page.data.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      type: row.type,
      read: row.read,
      createdAt: row.createdAt,
    })),
    meta: {
      total: page.meta.total,
      limit: page.meta.limit,
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor,
    },
  };
}
