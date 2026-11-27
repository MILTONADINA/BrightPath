import {
  compareToSchoolDeadline,
  evaluateSchoolInterval,
  intervalNeedsRuleReview,
  isValidSchoolTimeZone,
} from './research-school-time.helper';

const iv = (over: Record<string, unknown> = {}) =>
  ({
    startsAt: '2026-03-01T08:00:00+03:00',
    endsAt: '2026-03-01T09:00:00+03:00',
    timezone: 'Africa/Nairobi',
    timezoneRuleVersion: 'tzdb-2026a',
    ...over,
  }) as never;

describe('isValidSchoolTimeZone', () => {
  it('accepts IANA zones and refuses blanks, junk and non-strings', () => {
    expect(isValidSchoolTimeZone('Africa/Nairobi')).toBe(true);
    for (const bad of [
      '',
      '   ',
      'Mars/Olympus',
      'not a zone',
      undefined as never,
      5 as never,
    ])
      expect(isValidSchoolTimeZone(bad)).toBe(false);
  });
});

describe('evaluateSchoolInterval refusals', () => {
  it('refuses an invalid zone before anything else', () => {
    expect(evaluateSchoolInterval(iv({ timezone: 'Mars/Olympus' }))).toEqual({
      ok: false,
      reason: 'TIMEZONE_INVALID',
    });
  });
  it('requires a timezone rule version (no default rule is assumed)', () => {
    for (const v of ['', '  ', undefined])
      expect(evaluateSchoolInterval(iv({ timezoneRuleVersion: v }))).toEqual({
        ok: false,
        reason: 'TIMEZONE_RULE_VERSION_REQUIRED',
      });
  });
  it('refuses instants without an offset or unparseable instants', () => {
    expect(
      evaluateSchoolInterval(iv({ startsAt: '2026-03-01T08:00:00' })),
    ).toEqual({ ok: false, reason: 'INSTANT_INVALID' });
    expect(evaluateSchoolInterval(iv({ endsAt: 'garbage' }))).toEqual({
      ok: false,
      reason: 'INSTANT_INVALID',
    });
  });
  it('refuses an end that is not after the start', () => {
    expect(
      evaluateSchoolInterval(iv({ endsAt: '2026-03-01T08:00:00+03:00' })),
    ).toEqual({ ok: false, reason: 'INTERVAL_INVALID' });
    expect(
      evaluateSchoolInterval(iv({ endsAt: '2026-03-01T07:00:00+03:00' })),
    ).toEqual({ ok: false, reason: 'INTERVAL_INVALID' });
  });
});

describe('evaluateSchoolInterval success', () => {
  it('reports school-local days and the exact duration', () => {
    expect(evaluateSchoolInterval(iv())).toEqual({
      ok: true,
      startDay: '2026-03-01',
      endDay: '2026-03-01',
      durationMs: 3_600_000,
    });
  });
  it('uses the school zone, not UTC, for the local day', () => {
    const out = evaluateSchoolInterval(
      iv({ startsAt: '2026-03-01T22:30:00Z', endsAt: '2026-03-02T00:30:00Z' }),
    );
    expect(out).toMatchObject({
      ok: true,
      startDay: '2026-03-02',
      endDay: '2026-03-02',
    });
  });
});

describe('compareToSchoolDeadline', () => {
  const at = (iso: string) => Date.parse(iso);
  it('is before, on, and after the school-local deadline day', () => {
    expect(
      compareToSchoolDeadline(
        at('2026-03-01T10:00:00Z'),
        '2026-03-02',
        'Africa/Nairobi',
      ),
    ).toBe('before_deadline');
    expect(
      compareToSchoolDeadline(
        at('2026-03-02T10:00:00Z'),
        '2026-03-02',
        'Africa/Nairobi',
      ),
    ).toBe('on_deadline_day');
    expect(
      compareToSchoolDeadline(
        at('2026-03-03T10:00:00Z'),
        '2026-03-02',
        'Africa/Nairobi',
      ),
    ).toBe('after_deadline');
  });
  it('a deadline is missed only after the school-local day ends', () => {
    expect(
      compareToSchoolDeadline(
        at('2026-03-02T20:59:59Z'),
        '2026-03-02',
        'Africa/Nairobi',
      ),
    ).toBe('on_deadline_day');
    expect(
      compareToSchoolDeadline(
        at('2026-03-02T21:00:00Z'),
        '2026-03-02',
        'Africa/Nairobi',
      ),
    ).toBe('after_deadline');
  });
  it('is null for a malformed deadline day, an invalid zone or a non-finite instant', () => {
    expect(compareToSchoolDeadline(0, '2026-3-2', 'Africa/Nairobi')).toBeNull();
    expect(compareToSchoolDeadline(0, '2026-03-02', 'Mars/Olympus')).toBeNull();
    expect(
      compareToSchoolDeadline(NaN, '2026-03-02', 'Africa/Nairobi'),
    ).toBeNull();
  });
});

describe('intervalNeedsRuleReview', () => {
  it('flags only a changed rule version', () => {
    expect(intervalNeedsRuleReview('a', 'a')).toBe(false);
    expect(intervalNeedsRuleReview('a', 'b')).toBe(true);
  });
});
