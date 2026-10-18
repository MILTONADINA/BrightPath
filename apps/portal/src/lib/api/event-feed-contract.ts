export type EventFeedType =
  | 'new_notification'
  | 'new_message'
  | 'attendance_update'
  | 'grade_posted'
  | 'read_receipt_updated';

export interface EventFeedEvent {
  id: string;
  type: EventFeedType;
  entity_type: string;
  entity_id: string;
  payload: Record<string, unknown>;
  occurred_at: string;
}

export interface EventFeedPage {
  events: EventFeedEvent[];
  next_cursor: string;
  has_more: boolean;
  resync_required: boolean;
  retry_after_ms: number;
}

const EVENT_TYPES = new Set<EventFeedType>([
  'new_notification',
  'new_message',
  'attendance_update',
  'grade_posted',
  'read_receipt_updated',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function parseEvent(value: unknown): EventFeedEvent {
  if (!isRecord(value) || !EVENT_TYPES.has(value.type as EventFeedType)) {
    throw new Error('Invalid event feed item');
  }
  if (
    typeof value.id !== 'string' ||
    typeof value.entity_type !== 'string' ||
    typeof value.entity_id !== 'string' ||
    typeof value.occurred_at !== 'string'
  ) {
    throw new Error('Incomplete event feed item');
  }
  return {
    id: value.id,
    type: value.type as EventFeedType,
    entity_type: value.entity_type,
    entity_id: value.entity_id,
    payload: isRecord(value.payload) ? value.payload : {},
    occurred_at: value.occurred_at,
  };
}

export function parseEventFeedPage(value: unknown): EventFeedPage {
  if (
    !isRecord(value) ||
    !Array.isArray(value.events) ||
    typeof value.next_cursor !== 'string' ||
    typeof value.has_more !== 'boolean' ||
    typeof value.resync_required !== 'boolean' ||
    typeof value.retry_after_ms !== 'number' ||
    !Number.isFinite(value.retry_after_ms) ||
    value.retry_after_ms < 0
  ) {
    throw new Error('Invalid event feed response');
  }
  return {
    events: value.events.map(parseEvent),
    next_cursor: value.next_cursor,
    has_more: value.has_more,
    resync_required: value.resync_required,
    retry_after_ms: value.retry_after_ms,
  };
}
