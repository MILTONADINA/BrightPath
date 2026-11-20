import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  OTHER_LEAF,
  PERIOD_ID,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  buildActivityServices,
  domainCodeOf,
  inMemoryActivityStore,
  programmableFacts,
} from './testing/activities-us-acceptance.fixtures';

/**
 * Feature 03 FR-008 raced and replay lookups. The unique key is tenant + intent
 * (schema.prisma), so an intent used in a SIBLING leaf of the same tenant makes
 * the create fail with P2002 while the caller's leaf has no such row. The
 * follow-up (raced) lookup and every replay lookup must therefore carry the leaf
 * predicate, or the sibling leaf's effect is returned to this leaf.
 */

const SIB = {
  tenant_id: OTHER_LEAF.tenantId,
  organization_id: OTHER_LEAF.organizationId,
};
const OWN = {
  tenant_id: SCOPE.tenantId,
  organization_id: SCOPE.organizationId,
};
const STARTS = new Date('2026-11-20T14:00:00Z');
const ENDS = new Date('2026-11-20T15:00:00Z');

function world() {
  const store = inMemoryActivityStore({
    extra_curricular_activities: [{ id: ACTIVITY_ID, ...OWN }],
    activity_participation_records: [
      {
        id: 'own-participation',
        ...OWN,
        activity_id: ACTIVITY_ID,
        learner_id: LEARNER_ID,
        period_id: 'own-period',
        status: 'enrolled',
        intent_id: 'intent-own-enrol',
        created_by: ACTOR,
      },
      {
        id: 'sib-participation',
        ...SIB,
        activity_id: ACTIVITY_ID,
        learner_id: LEARNER_ID,
        period_id: PERIOD_ID,
        status: 'enrolled',
        intent_id: 'intent-sib-enrol',
        created_by: ACTOR,
      },
    ],
    activity_events: [
      {
        id: 'own-event',
        ...OWN,
        activity_id: ACTIVITY_ID,
        current_version: 1,
        status: 'scheduled',
      },
    ],
    activity_event_versions: [
      {
        ...SIB,
        event_id: 'sib-event',
        version: 1,
        starts_at: STARTS,
        ends_at: ENDS,
        location: null,
        created_by: ACTOR,
        intent_id: 'intent-sib-schedule',
      },
      {
        ...SIB,
        event_id: 'sib-event',
        version: 2,
        starts_at: STARTS,
        ends_at: ENDS,
        location: null,
        created_by: ACTOR,
        intent_id: 'intent-sib-change',
      },
    ],
    activity_results: [
      {
        id: 'own-result',
        ...OWN,
        participation_id: 'own-participation',
      },
    ],
    activity_result_versions: [
      {
        ...SIB,
        result_id: 'sib-result',
        version: 1,
        value: 'Won',
        source_ref: 'sheet-1',
        recorded_by: ACTOR,
        intent_id: 'intent-sib-result',
      },
    ],
    activity_recognitions: [
      {
        id: 'sib-recognition',
        ...SIB,
        result_id: 'own-result',
        state: 'PUBLISHED',
        audience: GRANTED_AUDIENCE,
        published_by: ACTOR,
        intent_id: 'intent-sib-recognition',
      },
    ],
    activity_media_publications: [
      {
        id: 'sib-media',
        ...SIB,
        media_object_id: 'media-object-1',
        learner_id: LEARNER_ID,
        audience: GRANTED_AUDIENCE,
        state: 'PUBLISHED',
        published_by: ACTOR,
        intent_id: 'intent-sib-media',
      },
    ],
  });
  return store;
}

async function settle(promise: Promise<unknown>) {
  try {
    return { ok: true as const, value: await promise };
  } catch (error) {
    return { ok: false as const, error };
  }
}

describe('feature 03 FR-008 raced and replay lookups', () => {
  it('INV-TENANCY-001 FR-008: a unique violation on scheduleEvent caused by a sibling-leaf intent never returns the sibling event', async () => {
    const store = world();
    const { events } = await buildActivityServices(store, programmableFacts());
    const outcome = await settle(
      events.scheduleEvent(SCOPE, ACTOR, ACTIVITY_ID, {
        intent_id: 'intent-sib-schedule',
        starts_at: STARTS.toISOString(),
        ends_at: ENDS.toISOString(),
      }),
    );
    expect(outcome.ok).toBe(false);
    if (outcome.ok) return;
    expect(outcome.error).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    expect(JSON.stringify(outcome.error)).not.toContain('sib-event');
    expect(store.rows('activity_events')).toHaveLength(1);
    expect(store.rows('activity_event_versions')).toHaveLength(2);
    expect(store.rows('audit_logs')).toEqual([]);
  });

  it('INV-TENANCY-001 FR-008: an intent that exists only in a sibling leaf is never replayed to this leaf by any replay or raced lookup', async () => {
    const store = world();
    const facts = programmableFacts();
    facts.setCorrector(ACTOR);
    const s = await buildActivityServices(store, facts);
    const attempts: Array<[string, () => Promise<unknown>, string?]> = [
      [
        'enrol',
        () =>
          s.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
            learner_id: LEARNER_ID,
            period_id: PERIOD_ID,
            intent_id: 'intent-sib-enrol',
          }),
        ErrorCode.RESOURCE_ALREADY_EXISTS,
      ],
      [
        'recordResult',
        () =>
          s.results.recordResult(SCOPE, ACTOR, 'own-event', {
            participation_id: 'own-participation',
            value: 'Won',
            source_ref: 'sheet-1',
            intent_id: 'intent-sib-result',
          }),
        ErrorCode.RESOURCE_ALREADY_EXISTS,
      ],
      [
        'correctResult',
        () =>
          s.corrections.correctResult(SCOPE, ACTOR, 'own-result', {
            base_version: 1,
            value: 'Won',
            source_ref: 'sheet-1',
            reason: 'Typo',
            intent_id: 'intent-sib-result',
          }),
      ],
      [
        'recognition',
        () =>
          s.recognition.publish(SCOPE, ACTOR, 'own-result', {
            audience: GRANTED_AUDIENCE,
            intent_id: 'intent-sib-recognition',
          }),
        ErrorCode.RESOURCE_ALREADY_EXISTS,
      ],
      [
        'media',
        () =>
          s.media.publish(SCOPE, ACTOR, {
            media_object_id: 'media-object-1',
            learner_id: LEARNER_ID,
            audience: GRANTED_AUDIENCE,
            intent_id: 'intent-sib-media',
          }),
        ErrorCode.RESOURCE_ALREADY_EXISTS,
      ],
      [
        'changeEvent',
        () =>
          s.events.changeEvent(SCOPE, ACTOR, 'own-event', {
            intent_id: 'intent-sib-change',
            base_version: 1,
            starts_at: STARTS.toISOString(),
            ends_at: ENDS.toISOString(),
          }),
      ],
    ];
    const snapshot = [
      'activity_participation_records',
      'activity_events',
      'activity_event_versions',
      'activity_results',
      'activity_result_versions',
      'activity_recognitions',
      'activity_media_publications',
    ].map((m) => store.snapshot(m));
    for (const [name, attempt, code] of attempts) {
      const outcome = await settle(attempt());
      expect({ name, ok: outcome.ok }).toEqual({ name, ok: false });
      if (outcome.ok) continue;
      if (code) {
        expect({
          name,
          code: await domainCodeOf(Promise.reject(outcome.error)),
        }).toEqual({ name, code });
      }
      expect(JSON.stringify(outcome.error)).not.toMatch(/sib-/);
    }
    expect(
      [
        'activity_participation_records',
        'activity_events',
        'activity_event_versions',
        'activity_results',
        'activity_result_versions',
        'activity_recognitions',
        'activity_media_publications',
      ].map((m) => store.snapshot(m)),
    ).toEqual(snapshot);
  });
});
