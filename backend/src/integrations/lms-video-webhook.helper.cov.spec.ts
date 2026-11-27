import {
  LmsVideoCallbackAccountThrottlerGuard,
  exactRawBody,
  parseMinimizedEvent,
  parseTimestampSeconds,
} from './lms-video-webhook.helper';

const EVENT = {
  event_id: 'evt-1',
  event_type: 'participant.joined',
  provider_session_ref: 'room-1',
  lesson_ref: '11111111-1111-4111-8111-111111111111',
  participant_ref: '22222222-2222-4222-8222-222222222222',
  occurred_at: '2026-11-10T12:00:00.000Z',
};

describe('lms video webhook helper gaps', () => {
  it('parses a numeric timestamp and prefers the staged raw body', () => {
    expect(parseTimestampSeconds('1700000000')).toBe(1700000000);
    expect(parseTimestampSeconds('')).toBeNull();
    expect(parseTimestampSeconds('12a')).toBeNull();
    expect(parseTimestampSeconds(null)).toBeNull();
    const raw = Buffer.from('raw');
    expect(exactRawBody({ rawBody: raw, body: Buffer.from('body') })).toBe(raw);
  });

  it('keys the account throttler by a hash of the path account ref', async () => {
    const guard = new LmsVideoCallbackAccountThrottlerGuard(
      {} as never,
      {} as never,
      {} as never,
    );
    const tracker = await (
      guard as unknown as {
        getTracker: (req: Record<string, unknown>) => Promise<string>;
      }
    ).getTracker({ params: { accountRef: 'acct-ref-1' } });
    expect(tracker).toMatch(/^lms-video-callback-account:[0-9a-f]{32}$/);
    const empty = await (
      guard as unknown as {
        getTracker: (req: Record<string, unknown>) => Promise<string>;
      }
    ).getTracker({});
    expect(empty.startsWith('lms-video-callback-account:')).toBe(true);
    expect(empty).not.toBe(tracker);
  });

  it('rejects an unparsable body, an array, and a non-date occurred_at', () => {
    expect(parseMinimizedEvent(Buffer.from('{'))).toBeNull();
    expect(parseMinimizedEvent(Buffer.from('[]'))).toBeNull();
    for (const occurred_at of [
      'not-a-date',
      '2026-00-01T00:00:00.000Z',
      '2026-11-10T25:00:00.000Z',
    ]) {
      expect(
        parseMinimizedEvent(
          Buffer.from(JSON.stringify({ ...EVENT, occurred_at })),
        ),
      ).toBeNull();
    }
    const parsed = parseMinimizedEvent(Buffer.from(JSON.stringify(EVENT)));
    expect(parsed?.eventKind).toBe('join');
    expect(parsed?.providerEventId).toBe('evt-1');
  });

  it('drops a body that validates but whose occurred_at is not an instant', async () => {
    await jest.isolateModulesAsync(async () => {
      jest.doMock('class-validator', () => ({
        ...jest.requireActual('class-validator'),
        validateSync: () => [],
      }));
      const { parseMinimizedEvent: parse } =
        await import('./lms-video-webhook.helper');
      expect(
        parse(
          Buffer.from(JSON.stringify({ ...EVENT, occurred_at: 'not-a-date' })),
        ),
      ).toBeNull();
    });
  });
});
