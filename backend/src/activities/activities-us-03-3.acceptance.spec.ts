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
  type ActivityStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * US-03.3 acceptance (BP-ACTIVITY-EVENT-SCHEDULE-AC-001,
 * BP-ACTIVITY-EVENT-SCHEDULE-001). Exercises FR-003 (versioned schedule with an
 * optimistic base_version) and FR-009 (replay-safe intents) through
 * ActivitiesEventsService. Notification of a conflicted change is owned by
 * BPA-COMMUNICATION-MODERATION ("separate admitted delivery"); this feature emits
 * none, which is what is proved here.
 */

const window = {
  intent_id: SCHEDULE_INTENT,
  starts_at: '2026-11-20T14:00:00Z',
  ends_at: '2026-11-20T15:00:00Z',
  location: 'Hall A',
};

/** Rows a schedule operation must never create or change. */
const NEVER_WRITTEN_BY_SCHEDULE = [
  'activity_participation_records',
  'activity_results',
  'activity_result_versions',
  'activity_recognitions',
  'activity_media_publications',
  ...FOREIGN_AUTHORITY_MODELS,
];

function expectScheduleOnlyEffects(store: ActivityStore) {
  expect(store.writtenModels()).toEqual([
    'activity_event_versions',
    'activity_events',
    'audit_logs',
  ]);
  for (const model of NEVER_WRITTEN_BY_SCHEDULE) {
    expect(store.rows(model)).toEqual([]);
  }
  for (const model of FOREIGN_AUTHORITY_MODELS) {
    expect(store.accessed.has(model)).toBe(false);
  }
}

async function scheduled() {
  const store = seededStore();
  const services = await buildActivityServices(store, programmableFacts());
  const created = await services.events.scheduleEvent(
    SCOPE,
    ACTOR,
    ACTIVITY_ID,
    window,
  );
  return { store, services, created };
}

describe('US-03.3 Schedule or change an activity or event (BP-ACTIVITY-EVENT-SCHEDULE-AC-001)', () => {
  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: scheduling creates version 1 and enrols no learner, authorizes no transport, collects no consent and publishes nothing', async () => {
    const { store, created } = await scheduled();

    expect(created).toMatchObject({ version: 1 });
    expect(store.rows('activity_events')).toEqual([
      expect.objectContaining({
        id: created.event_id,
        current_version: 1,
        status: 'scheduled',
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      }),
    ]);
    expectScheduleOnlyEffects(store);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: two conflicting changes from the same base version: the second is refused and the prior version survives', async () => {
    const { store, services, created } = await scheduled();
    const original = store.snapshot('activity_event_versions');

    const first = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      created.event_id,
      {
        ...window,
        intent_id: CHANGE_INTENT,
        base_version: 1,
        starts_at: '2026-11-21T14:00:00Z',
        ends_at: '2026-11-21T15:00:00Z',
      },
    );
    const second = await services.events
      .changeEvent(SCOPE, ACTOR, created.event_id, {
        ...window,
        intent_id: 'intent-change-02',
        base_version: 1,
        location: 'Field B',
      })
      .catch((error: unknown) => error);

    expect(first).toMatchObject({ version: 2 });
    expect(second).toBeInstanceOf(DomainException);
    expect((second as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    );
    expect((second as DomainException).getResponse()).toMatchObject({
      details: { current_version: 2 },
    });

    const versions = store.rows('activity_event_versions');
    expect(versions.map((v) => v.version)).toEqual([1, 2]);
    expect(store.snapshot('activity_event_versions')[0]).toEqual(original[0]);
    expect(versions[1]).toMatchObject({ supersedes_version: 1 });
    expect(versions.some((v) => v.location === 'Field B')).toBe(false);
    expect(store.rows('activity_events')[0]).toMatchObject({
      current_version: 2,
    });
    expect(store.rows('audit_logs').map((a) => [a.action, a.status])).toEqual([
      ['activity.event.scheduled', 'success'],
      ['activity.event.changed', 'success'],
      ['activity.event.change_refused', 'refused'],
    ]);
    expectScheduleOnlyEffects(store);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: concurrent changes from the same base: exactly one wins and the loser writes no version', async () => {
    const { store, services, created } = await scheduled();

    const outcomes = await Promise.allSettled([
      services.events.changeEvent(SCOPE, ACTOR, created.event_id, {
        ...window,
        intent_id: 'intent-change-a',
        base_version: 1,
        location: 'Room A',
      }),
      services.events.changeEvent(SCOPE, ACTOR, created.event_id, {
        ...window,
        intent_id: 'intent-change-b',
        base_version: 1,
        location: 'Room B',
      }),
    ]);

    const won = outcomes.filter((o) => o.status === 'fulfilled');
    const lost = outcomes.filter(
      (o): o is PromiseRejectedResult => o.status === 'rejected',
    );
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect((lost[0].reason as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_BASE_VERSION,
    );
    expect(store.rows('activity_event_versions').map((v) => v.version)).toEqual(
      [1, 2],
    );
    expectScheduleOnlyEffects(store);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: replaying the winning change returns the same version and appends nothing', async () => {
    const { store, services, created } = await scheduled();
    const change = {
      ...window,
      intent_id: CHANGE_INTENT,
      base_version: 1,
      location: 'Room A',
    };

    const first = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      created.event_id,
      change,
    );
    const replay = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      created.event_id,
      change,
    );

    expect(replay).toMatchObject({ version: first.version });
    expect(store.rows('activity_event_versions')).toHaveLength(2);
    expectScheduleOnlyEffects(store);
  });
});
