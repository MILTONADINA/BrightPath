import {
  toSessionDate,
  toSessionTime,
  durationMinutes,
  toSessionResponse,
} from './activities-sessions.helpers';
import { BadRequestException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  CHANGE_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS,
  buildActivityServices,
  programmableFacts,
  seededStore,
} from './testing/activities-us-acceptance.fixtures';

describe('activities-sessions.helpers', () => {
  describe('toSessionDate', () => {
    it('parses a YYYY-MM-DD into a UTC-midnight Date', () => {
      expect(toSessionDate('2026-03-25').toISOString()).toBe(
        '2026-03-25T00:00:00.000Z',
      );
    });

    it('truncates a full ISO string to the date part', () => {
      expect(toSessionDate('2026-03-25T14:30:00Z').toISOString()).toBe(
        '2026-03-25T00:00:00.000Z',
      );
    });
  });

  describe('toSessionTime', () => {
    it('parses HH:mm into a 1970-epoch Date', () => {
      expect(toSessionTime('14:00').toISOString()).toBe(
        '1970-01-01T14:00:00.000Z',
      );
    });

    it('accepts HH:mm:ss', () => {
      expect(toSessionTime('14:30:15').toISOString()).toBe(
        '1970-01-01T14:30:15.000Z',
      );
    });
  });

  describe('durationMinutes', () => {
    it('computes whole minutes between two times', () => {
      expect(durationMinutes('14:00', '15:30')).toBe(90);
    });

    it('returns null when either time is missing', () => {
      expect(durationMinutes(undefined, '15:30')).toBeNull();
      expect(durationMinutes('14:00', undefined)).toBeNull();
      expect(durationMinutes(undefined, undefined)).toBeNull();
    });

    it('returns null when end is not after start', () => {
      expect(durationMinutes('15:30', '14:00')).toBeNull();
      expect(durationMinutes('14:00', '14:00')).toBeNull();
    });
  });

  describe('toSessionResponse', () => {
    const baseRow = {
      id: 's1',
      tenant_id: 't1',
      activity_id: 'a1',
      session_date: new Date('2026-03-25T00:00:00Z'),
      session_time: new Date('1970-01-01T14:00:00Z'),
      duration_minutes: 90,
      location: 'Gym',
      description: 'Bring water',
      status: 'completed',
      outcome: 'won-3-1-outcome-tag',
      attendance_taken: false,
      created_at: new Date('2026-03-20T10:00:00Z'),
      updated_at: new Date('2026-03-21T11:00:00Z'),
      extra_curricular_activities: { id: 'a1' } as never,
    };

    it('emits both real columns and the portal wire vocabulary', () => {
      const out = toSessionResponse(baseRow as never);
      expect(out).toMatchObject({
        id: 's1',
        session_date: '2026-03-25',
        session_time: '14:00',
        start_time: '14:00',
        end_time: '15:30',
        duration_minutes: 90,
        location: 'Gym',
        description: 'Bring water',
        notes: 'Bring water',
        outcome: 'won-3-1-outcome-tag',
        status: 'completed',
        attendance_taken: false,
        created_at: '2026-03-20T10:00:00.000Z',
        updated_at: '2026-03-21T11:00:00.000Z',
      });
    });

    it('nulls start/end when session_time and duration are absent', () => {
      const out = toSessionResponse({
        ...baseRow,
        session_time: null,
        duration_minutes: null,
        created_at: null,
        updated_at: null,
      } as never);
      expect(out.start_time).toBeNull();
      expect(out.session_time).toBeNull();
      expect(out.end_time).toBeNull();
      expect(out.created_at).toBeNull();
      expect(out.updated_at).toBeNull();
    });

    it('nulls end_time when a start exists but duration is null', () => {
      const out = toSessionResponse({
        ...baseRow,
        duration_minutes: null,
      } as never);
      expect(out.start_time).toBe('14:00');
      expect(out.end_time).toBeNull();
    });
  });
});

/**
 * BPA-ACTIVITIES D3 anchor (features/feature-03-activities.md, Test Coverage
 * Map). Drives the real FR-003 schedule primitive (ActivitiesEventsService,
 * which owns event versions; the legacy session helpers above format the old
 * activity_sessions rows) over the in-memory store. Scheduling and changing an
 * event may write only event rows and their audit facts.
 */
describe('BPA-ACTIVITIES D3', () => {
  /** Everything a schedule must never create, enrol, authorize or publish. */
  const NEVER_BY_SCHEDULE = [
    'activity_participation_records',
    'activity_participation',
    'activity_sessions',
    'activity_session_attendance',
    'activity_results',
    'activity_result_versions',
    'activity_recognitions',
    'activity_media_publications',
    ...FOREIGN_AUTHORITY_MODELS,
  ];

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish', async () => {
    const store = seededStore();
    const facts = programmableFacts();
    const services = await buildActivityServices(store, facts);
    const window = {
      intent_id: SCHEDULE_INTENT,
      starts_at: '2026-11-20T14:00:00Z',
      ends_at: '2026-11-20T15:00:00Z',
      location: 'Hall A',
    };

    const created = await services.events.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      window,
    );
    const replay = await services.events.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      window,
    );
    const changed = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      created.event_id,
      {
        ...window,
        intent_id: CHANGE_INTENT,
        base_version: 1,
        location: 'Field B',
      },
    );
    const stale = await services.events
      .changeEvent(SCOPE, ACTOR, created.event_id, {
        ...window,
        intent_id: 'intent-change-stale',
        base_version: 1,
        location: 'Room C',
      })
      .catch((error: unknown) => error);
    await expect(
      services.events.scheduleEvent(SCOPE, ACTOR, ACTIVITY_ID, {
        ...window,
        intent_id: 'intent-schedule-inverted',
        ends_at: '2026-11-20T13:00:00Z',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(created).toMatchObject({ version: 1 });
    expect(replay).toMatchObject({ event_id: created.event_id, version: 1 });
    expect(changed).toMatchObject({ event_id: created.event_id, version: 2 });
    expect((stale as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    );
    expect(store.rows('activity_events')).toEqual([
      expect.objectContaining({
        id: created.event_id,
        current_version: 2,
        status: 'scheduled',
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      }),
    ]);
    expect(
      store.rows('activity_event_versions').map((v) => [v.version, v.location]),
    ).toEqual([
      [1, 'Hall A'],
      [2, 'Field B'],
    ]);

    // Only event rows and audit facts were written.
    expect(store.writtenModels()).toEqual([
      'activity_event_versions',
      'activity_events',
      'audit_logs',
    ]);
    for (const model of NEVER_BY_SCHEDULE) {
      expect(store.rows(model)).toEqual([]);
      expect(store.accessed.has(model)).toBe(false);
    }
    // No consent, custody, eligibility or scan fact was read or collected.
    for (const read of Object.values(facts.port)) {
      expect(read).not.toHaveBeenCalled();
    }
    for (const audit of store.rows('audit_logs')) {
      expect(String(audit.action)).toMatch(/^activity\.event\./);
    }
  });
});
