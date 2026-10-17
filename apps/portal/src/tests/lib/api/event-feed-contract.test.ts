import { describe, expect, it } from 'vitest';
import { parseEventFeedPage } from '@/lib/api/event-feed-contract';

const valid = () => ({
  events: [
    {
      id: 'event-1',
      type: 'new_notification',
      entity_type: 'notification',
      entity_id: 'notification-1',
      payload: { notificationId: 'notification-1' },
      occurred_at: '2026-09-04T00:00:00.000Z',
    },
  ],
  next_cursor: 'opaque',
  has_more: false,
  resync_required: false,
  retry_after_ms: 10_000,
});

describe('parseEventFeedPage', () => {
  it('accepts the validated backend contract', () => {
    expect(parseEventFeedPage(valid())).toEqual(valid());
  });

  it('treats event payloads as optional non-authoritative hints', () => {
    const response = valid();
    response.events[0].payload = [] as never;
    expect(parseEventFeedPage(response).events[0].payload).toEqual({});
  });

  it.each([
    null,
    [],
    {},
    { ...valid(), events: {} },
    { ...valid(), next_cursor: 2 },
    { ...valid(), has_more: 'yes' },
    { ...valid(), resync_required: 0 },
    { ...valid(), retry_after_ms: Number.NaN },
    { ...valid(), retry_after_ms: -1 },
  ])('rejects a malformed page: %p', (value) => {
    expect(() => parseEventFeedPage(value)).toThrow('Invalid event feed response');
  });

  it.each([
    { ...valid().events[0], type: 'invented' },
    { ...valid().events[0], id: 1 },
    { ...valid().events[0], entity_type: null },
    { ...valid().events[0], entity_id: undefined },
    { ...valid().events[0], occurred_at: 1 },
  ])('rejects a malformed event item: %p', (item) => {
    expect(() => parseEventFeedPage({ ...valid(), events: [item] })).toThrow();
  });
});
