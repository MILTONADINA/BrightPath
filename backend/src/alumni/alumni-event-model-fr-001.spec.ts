import {
  resolveLocalInstant,
  resolveLocalInterval,
  timezoneRuleVersion,
} from './alumni-event-local-time.helper';
import { publishAlumniEventVersion } from './alumni-event-version.helper';
import {
  CTX,
  EVENT,
  INTENT,
  fakeDeps,
  publishedEvent,
  publishedVersion,
  rejection,
} from './alumni-event-model.spec-fixtures';

describe('FR-001 versioned event with an unambiguous school-local interval', () => {
  it('refuses a date-only value and resolves a full local value through the zone', () => {
    expect(resolveLocalInstant('2026-12-12', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_date_only',
    });
    const ok = resolveLocalInstant('2026-12-12T18:00', 'Africa/Nairobi');
    expect(ok.ok && ok.utc.toISOString()).toBe('2026-12-12T15:00:00.000Z');
  });

  it('refuses a wall clock in a clock-change gap or overlap instead of guessing', () => {
    // America/New_York: 2026-03-08 02:30 never happens; 2026-11-01 01:30 happens twice.
    expect(resolveLocalInstant('2026-03-08T02:30', 'America/New_York')).toEqual(
      { ok: false, code: 'local_time_dst_gap' },
    );
    expect(resolveLocalInstant('2026-11-01T01:30', 'America/New_York')).toEqual(
      { ok: false, code: 'local_time_dst_overlap' },
    );
    expect(resolveLocalInstant('2026-02-30T10:00', 'Africa/Nairobi')).toEqual({
      ok: false,
      code: 'local_time_invalid',
    });
  });

  it('refuses an invalid zone, an unknown rule version and a non-increasing interval', () => {
    const base = {
      localStart: '2026-12-12T18:00',
      localEnd: '2026-12-12T21:00',
      timezone: 'Africa/Nairobi',
      ruleVersion: '2025b',
    };
    expect(resolveLocalInterval({ ...base, timezone: 'Mars/Base' })).toEqual({
      ok: false,
      code: 'timezone_invalid',
    });
    expect(resolveLocalInterval({ ...base, ruleVersion: null })).toEqual({
      ok: false,
      code: 'timezone_rule_version_unknown',
    });
    expect(
      resolveLocalInterval({ ...base, localEnd: '2026-12-12T17:00' }),
    ).toEqual({ ok: false, code: 'local_interval_not_increasing' });
    expect(timezoneRuleVersion({ tz: 'not-a-version' })).toBeNull();
    expect(timezoneRuleVersion({ tz: '2025b' })).toBe('2025b');
  });

  it('publication of a date-only version is refused naming the interval contract', async () => {
    const deps = fakeDeps();
    deps.db.alumni_events.findFirst.mockResolvedValue(
      publishedEvent({ model_state: 'DRAFT', published_version: null }),
    );
    deps.db.alumni_event_versions.findFirst.mockResolvedValue(
      publishedVersion({
        state: 'DRAFT',
        local_start: '2026-12-12',
        publish_intent_id: null,
      }),
    );
    deps.db.alumni_event_locations.findFirst.mockResolvedValue({
      validated_at: new Date(),
    });
    const refused = await rejection(
      publishAlumniEventVersion(deps, CTX, EVENT, 1, INTENT),
    );
    expect(refused.status).toBe(422);
    expect(refused.code).toBe('ALUMNI.EVENT.PUBLICATION_REFUSED');
    expect(refused.body.details).toMatchObject({
      missing: ['interval_contract'],
      interval_code: 'local_time_date_only',
    });
    expect(deps.db.alumni_event_versions.update).not.toHaveBeenCalled();
  });
});
