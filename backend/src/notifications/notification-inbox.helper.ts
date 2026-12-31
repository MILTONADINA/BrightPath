import type {
  NotificationInboxItemDto,
  NotificationInboxMetaDto,
  NotificationInboxPageDto,
  NotificationRouteDto,
} from './dto/notification-inbox.dto';
import type { Notification } from './notification-push.service';

/**
 * features/feature-09 NI-1: turn the internal notification record into the
 * served item. Metadata is producer-written and untrusted on the way out, so
 * each route field is copied only when it has the expected shape.
 */

/** A plain in-app path: no scheme, host, query, fragment or dot segment. */
const ROUTE = /^(\/[A-Za-z0-9_-]+)+$/;
const NAME = /^[A-Za-z][A-Za-z0-9_]{0,39}$/;
const ENTITY_ID = /^[A-Za-z0-9_-]{1,64}$/;
const CHANNEL = /^[a-z_]{1,20}$/;

const text = (value: unknown, shape: RegExp): string | undefined =>
  typeof value === 'string' && value.length <= 200 && shape.test(value)
    ? value
    : undefined;

function toRoute(metadata: Record<string, unknown> | null | undefined) {
  const source = metadata ?? {};
  const route: NotificationRouteDto = {};
  const fields = [
    ['route', ROUTE],
    ['type', NAME],
    ['category', NAME],
    ['id', ENTITY_ID],
  ] as const;
  for (const [key, shape] of fields) {
    const value = text(source[key], shape);
    if (value !== undefined) route[key] = value;
  }
  return route;
}

function toItem(record: Notification): NotificationInboxItemDto {
  const channels: unknown[] = Array.isArray(record.channels)
    ? record.channels
    : [];
  return {
    id: record.id,
    title: record.title,
    message: record.message,
    type: record.type,
    channels: channels.filter(
      (c): c is string => typeof c === 'string' && CHANNEL.test(c),
    ),
    read: record.read === true,
    createdAt: record.createdAt.toISOString(),
    data: toRoute(record.data),
  };
}

export function toInboxPage(page: {
  data: Notification[];
  meta: NotificationInboxMetaDto;
}): NotificationInboxPageDto {
  return {
    data: page.data.map(toItem),
    meta: page.meta,
    pagination: 'LIVE_KEYSET',
  };
}
