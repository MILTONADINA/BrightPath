// BPB-RESEARCH-SUPERVISION FR-023 / US-77.7 - school-local time behaviour.
import {
  compareToSchoolDeadline,
  evaluateSchoolInterval,
  intervalNeedsRuleReview,
  isValidSchoolTimeZone,
} from './research-school-time.helper';

describe('research supervision FR-023 school-local intervals', () => {
  const instant = Date.parse('2026-11-10T03:30:00Z');

  it('FR-023 derives the school-local day from the school timezone, not UTC', () => {
    // 03:30Z is still 2026-11-09 in Chicago (UTC-6) but already 2026-11-10 in Lagos (UTC+1).
    const interval = {
      startsAt: '2026-11-10T03:30:00Z',
      endsAt: '2026-11-10T04:30:00Z',
      timezoneRuleVersion: 'tzdb-2026a',
    };
    expect(
      evaluateSchoolInterval({ ...interval, timezone: 'America/Chicago' }),
    ).toMatchObject({ ok: true, startDay: '2026-11-09', endDay: '2026-11-09' });
    expect(
      evaluateSchoolInterval({ ...interval, timezone: 'Africa/Lagos' }),
    ).toMatchObject({ ok: true, startDay: '2026-11-10', endDay: '2026-11-10' });
  });

  it('FR-023 stores a defence interval as instants with timezone and rule version', () => {
    const verdict = evaluateSchoolInterval({
      startsAt: '2026-11-20T09:00:00+01:00',
      endsAt: '2026-11-20T11:00:00+01:00',
      timezone: 'Africa/Lagos',
      timezoneRuleVersion: 'tzdb-2026a',
    });
    expect(verdict).toEqual({
      ok: true,
      startDay: '2026-11-20',
      endDay: '2026-11-20',
      durationMs: 2 * 60 * 60 * 1000,
    });
  });

  it('FR-023 refuses an invalid zone, a floating time, an inverted interval and a missing rule version', () => {
    const base = {
      startsAt: '2026-11-20T09:00:00Z',
      endsAt: '2026-11-20T10:00:00Z',
      timezone: 'Africa/Lagos',
      timezoneRuleVersion: 'tzdb-2026a',
    };
    expect(
      evaluateSchoolInterval({ ...base, timezone: 'Mars/Olympus' }),
    ).toEqual({
      ok: false,
      reason: 'TIMEZONE_INVALID',
    });
    expect(
      evaluateSchoolInterval({ ...base, startsAt: '2026-11-20T09:00:00' }),
    ).toEqual({
      ok: false,
      reason: 'INSTANT_INVALID',
    });
    expect(
      evaluateSchoolInterval({ ...base, endsAt: '2026-11-20T08:00:00Z' }),
    ).toEqual({
      ok: false,
      reason: 'INTERVAL_INVALID',
    });
    expect(
      evaluateSchoolInterval({ ...base, timezoneRuleVersion: '' }),
    ).toEqual({
      ok: false,
      reason: 'TIMEZONE_RULE_VERSION_REQUIRED',
    });
  });

  it('FR-023 compares deadlines as school-local days and flags a changed timezone rule for review', () => {
    expect(compareToSchoolDeadline(instant, '2026-11-10', 'Africa/Lagos')).toBe(
      'on_deadline_day',
    );
    expect(
      compareToSchoolDeadline(instant, '2026-11-10', 'America/Chicago'),
    ).toBe('before_deadline');
    expect(compareToSchoolDeadline(instant, '2026-11-09', 'Africa/Lagos')).toBe(
      'after_deadline',
    );
    expect(
      compareToSchoolDeadline(instant, 'not-a-day', 'Africa/Lagos'),
    ).toBeNull();
    expect(isValidSchoolTimeZone('Africa/Lagos')).toBe(true);
    expect(intervalNeedsRuleReview('tzdb-2026a', 'tzdb-2026b')).toBe(true);
    expect(intervalNeedsRuleReview('tzdb-2026a', 'tzdb-2026a')).toBe(false);
  });
});
