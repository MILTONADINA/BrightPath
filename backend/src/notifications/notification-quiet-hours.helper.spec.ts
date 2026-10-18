import { isInNotificationQuietHours } from './notification-quiet-hours.helper';

/**
 * Quiet hours decide whether a parent's phone buzzes at 02:00. The two things a
 * user can get wrong here are (a) the window is evaluated in the SERVER's clock
 * instead of the tenant's — the backend runs on Vercel (UTC) while African
 * tenants sit at UTC-1..+4, so a 22:00–07:00 window silently shifts by hours —
 * and (b) an overnight window that wraps past midnight is treated as an empty
 * range, which would let every night-time push through.
 *
 * The clock is pinned with fake timers: this helper reads `new Date()`, so
 * without a fixed instant the assertions below would flip with wall-clock time.
 */
describe('isInNotificationQuietHours', () => {
  /** Pin the real instant every test reasons from. */
  function atUtc(iso: string): void {
    jest.useFakeTimers({ now: new Date(iso) });
  }

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  describe('same-day window (start <= end)', () => {
    it('is inside the window between start and end', () => {
      atUtc('2026-06-01T09:30:00.000Z');
      expect(isInNotificationQuietHours('08:00', '17:00', 'UTC')).toBe(true);
    });

    it('is outside the window before start', () => {
      atUtc('2026-06-01T07:59:00.000Z');
      expect(isInNotificationQuietHours('08:00', '17:00', 'UTC')).toBe(false);
    });

    it('is outside the window after end', () => {
      atUtc('2026-06-01T17:30:00.000Z');
      expect(isInNotificationQuietHours('08:00', '17:00', 'UTC')).toBe(false);
    });

    it('includes the start minute (>= start)', () => {
      atUtc('2026-06-01T08:00:00.000Z');
      expect(isInNotificationQuietHours('08:00', '17:00', 'UTC')).toBe(true);
    });

    // Exclusive end: a 08:00-17:00 window must release delivery AT 17:00, not
    // hold it for one more minute.
    it('excludes the end minute (< end)', () => {
      atUtc('2026-06-01T17:00:00.000Z');
      expect(isInNotificationQuietHours('08:00', '17:00', 'UTC')).toBe(false);
    });

    it('resolves minutes, not just whole hours', () => {
      atUtc('2026-06-01T08:29:00.000Z');
      expect(isInNotificationQuietHours('08:30', '09:00', 'UTC')).toBe(false);
      expect(isInNotificationQuietHours('08:15', '09:00', 'UTC')).toBe(true);
    });
  });

  describe('overnight window (start > end) wraps past midnight', () => {
    it('is quiet late in the evening, after start', () => {
      atUtc('2026-06-01T23:30:00.000Z');
      expect(isInNotificationQuietHours('22:00', '07:00', 'UTC')).toBe(true);
    });

    it('is quiet early in the morning, before end', () => {
      atUtc('2026-06-01T06:59:00.000Z');
      expect(isInNotificationQuietHours('22:00', '07:00', 'UTC')).toBe(true);
    });

    it('is NOT quiet in the middle of the day', () => {
      atUtc('2026-06-01T12:00:00.000Z');
      expect(isInNotificationQuietHours('22:00', '07:00', 'UTC')).toBe(false);
    });

    it('excludes the wrapped end minute (< end)', () => {
      atUtc('2026-06-01T07:00:00.000Z');
      expect(isInNotificationQuietHours('22:00', '07:00', 'UTC')).toBe(false);
    });
  });

  describe('tenant timezone, not server time, decides', () => {
    // 20:00 UTC is 23:00 in Nairobi (UTC+3): inside a 22:00-07:00 window for the
    // tenant, outside it for the UTC server. Evaluating in server time would
    // push a notification into a Kenyan family's night.
    it('treats 20:00 UTC as quiet for an Africa/Nairobi tenant', () => {
      atUtc('2026-06-01T20:00:00.000Z');
      expect(
        isInNotificationQuietHours('22:00', '07:00', 'Africa/Nairobi'),
      ).toBe(true);
    });

    it('treats the same instant as NOT quiet for a UTC tenant', () => {
      atUtc('2026-06-01T20:00:00.000Z');
      expect(isInNotificationQuietHours('22:00', '07:00', 'UTC')).toBe(false);
    });

    // A west-African tenant sits BEHIND UTC, so the shift must go the other way.
    it('treats 06:30 UTC as quiet for an Africa/Lagos tenant (UTC+1 → 07:30)', () => {
      atUtc('2026-06-01T06:30:00.000Z');
      expect(isInNotificationQuietHours('07:00', '09:00', 'Africa/Lagos')).toBe(
        true,
      );
      expect(isInNotificationQuietHours('07:00', '09:00', 'UTC')).toBe(false);
    });
  });

  describe('degraded inputs fail open to UTC rather than throwing', () => {
    // A persisted junk timezone must not 500 the delivery path.
    it('falls back to UTC for an unparseable timezone', () => {
      atUtc('2026-06-01T20:00:00.000Z');
      expect(
        isInNotificationQuietHours('19:00', '21:00', 'Not/ARealZone'),
      ).toBe(true);
    });

    // Proves the fallback is UTC specifically: a real Nairobi tenant would be at
    // 23:00 (outside 19:00-21:00) for this same instant.
    it('uses UTC — not the tenant offset — once the timezone is invalid', () => {
      atUtc('2026-06-01T20:00:00.000Z');
      expect(
        isInNotificationQuietHours('19:00', '21:00', 'Not/ARealZone'),
      ).toBe(true);
      expect(
        isInNotificationQuietHours('19:00', '21:00', 'Africa/Nairobi'),
      ).toBe(false);
    });

    it('treats missing hour/minute parts as 00:00 instead of NaN', () => {
      atUtc('2026-06-01T20:00:00.000Z');
      jest.spyOn(Intl, 'DateTimeFormat').mockImplementation(
        () =>
          ({
            formatToParts: () => [{ type: 'literal', value: ':' }],
          }) as unknown as Intl.DateTimeFormat,
      );
      // 00:00 is inside 00:00-01:00 and outside 01:00-02:00. A NaN would make
      // both comparisons false and silently disable quiet hours.
      expect(isInNotificationQuietHours('00:00', '01:00', 'UTC')).toBe(true);
      expect(isInNotificationQuietHours('01:00', '02:00', 'UTC')).toBe(false);
    });
  });
});
