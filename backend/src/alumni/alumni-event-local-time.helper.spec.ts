import {
  isIanaTimezone,
  resolveLocalInstant,
  resolveLocalInterval,
} from './alumni-event-local-time.helper';

describe('alumni event local time resolution', () => {
  it('isIanaTimezone rejects empty, null and unknown zones and accepts IANA zones', () => {
    expect(isIanaTimezone(null)).toBe(false);
    expect(isIanaTimezone(undefined)).toBe(false);
    expect(isIanaTimezone('')).toBe(false);
    expect(isIanaTimezone('Not/AZone')).toBe(false);
    expect(isIanaTimezone('Africa/Nairobi')).toBe(true);
  });

  it('resolveLocalInstant refuses missing, date-only and malformed local values', () => {
    expect(resolveLocalInstant(null, 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_missing',
    });
    expect(resolveLocalInstant('', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_missing',
    });
    expect(resolveLocalInstant('2026-11-12', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_date_only',
    });
    expect(resolveLocalInstant('12/11/2026 10:00', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_invalid',
    });
  });

  it('resolveLocalInstant refuses an invalid zone and impossible calendar values', () => {
    expect(resolveLocalInstant('2026-11-12T10:00', 'Nope/Zone')).toEqual({
      ok: false,
      code: 'timezone_invalid',
    });
    expect(resolveLocalInstant('2026-02-30T10:00', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_invalid',
    });
  });

  it('resolveLocalInstant maps a valid wall clock to its single UTC instant', () => {
    const r = resolveLocalInstant('2026-11-12T10:00', 'Africa/Nairobi');
    expect(r).toEqual({ ok: true, utc: new Date('2026-11-12T07:00:00Z') });
  });

  it('resolveLocalInstant refuses a DST gap and a DST overlap, never defaulting', () => {
    expect(resolveLocalInstant('2026-03-08T02:30', 'America/New_York')).toEqual(
      { ok: false, code: 'local_time_dst_gap' },
    );
    expect(resolveLocalInstant('2026-11-01T01:30', 'America/New_York')).toEqual(
      { ok: false, code: 'local_time_dst_overlap' },
    );
  });

  describe('resolveLocalInterval', () => {
    const base = {
      localStart: '2026-11-12T10:00',
      localEnd: '2026-11-12T12:00',
      timezone: 'Africa/Nairobi',
      ruleVersion: '2026a',
    };
    it('refuses a missing or invalid timezone and an unknown rule version', () => {
      expect(resolveLocalInterval({ ...base, timezone: null })).toEqual({
        ok: false,
        code: 'timezone_invalid',
      });
      expect(resolveLocalInterval({ ...base, timezone: 'Bad/Zone' })).toEqual({
        ok: false,
        code: 'timezone_invalid',
      });
      expect(resolveLocalInterval({ ...base, ruleVersion: null })).toEqual({
        ok: false,
        code: 'timezone_rule_version_unknown',
      });
    });
    it('propagates a start or end refusal', () => {
      expect(resolveLocalInterval({ ...base, localStart: null })).toEqual({
        ok: false,
        code: 'local_time_missing',
      });
      expect(resolveLocalInterval({ ...base, localEnd: '2026-11-12' })).toEqual(
        { ok: false, code: 'local_time_date_only' },
      );
    });
    it('refuses a non-increasing interval and resolves an increasing one with its calendar version', () => {
      expect(
        resolveLocalInterval({ ...base, localEnd: '2026-11-12T10:00' }),
      ).toEqual({ ok: false, code: 'local_interval_not_increasing' });
      expect(resolveLocalInterval(base)).toEqual({
        ok: true,
        startUtc: new Date('2026-11-12T07:00:00Z'),
        endUtc: new Date('2026-11-12T09:00:00Z'),
        timezoneCalendarVersion: 'gregory@iana-tzdata-2026a/Africa/Nairobi',
      });
    });
  });
});
