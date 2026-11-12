import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  ENROL_INTENT,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  MEDIA_INTENT,
  PERIOD_ID,
  RECOGNITION_INTENT,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS,
  IDENTITY_KEY,
  JUDGMENT_KEY,
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
  type ActivityStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * US-03.1 acceptance (BP-ACTIVITY-PARTICIPATION-AC-001, BP-ACTIVITY-PARTICIPATION-001).
 * Exercises FR-001 (separation), FR-002 (participation), FR-004 (result) and
 * FR-005/FR-006 (separate publication operations re-reading consent).
 */

const PUBLIC_PROJECTIONS = [
  'activity_recognitions',
  'activity_media_publications',
] as const;

async function recordParticipationAndResult() {
  const store = seededStore();
  const facts = programmableFacts();
  const services = await buildActivityServices(store, facts);
  const participation = (await services.records.enrolLearner(
    SCOPE,
    ACTOR,
    ACTIVITY_ID,
    { learner_id: LEARNER_ID, period_id: PERIOD_ID, intent_id: ENROL_INTENT },
  )) as { id: string };
  const event = await services.events.scheduleEvent(SCOPE, ACTOR, ACTIVITY_ID, {
    intent_id: SCHEDULE_INTENT,
    starts_at: '2026-11-20T14:00:00Z',
    ends_at: '2026-11-20T15:00:00Z',
    location: 'Hall A',
  });
  const result = await services.results.recordResult(
    SCOPE,
    ACTOR,
    event.event_id,
    {
      participation_id: participation.id,
      value: 'Won the round-robin',
      source_ref: 'coach-sheet-7',
      intent_id: RESULT_INTENT,
    },
  );
  return { store, facts, services, participation, result };
}

function expectNoPublicProjection(store: ActivityStore) {
  for (const model of PUBLIC_PROJECTIONS) expect(store.rows(model)).toEqual([]);
}

describe('US-03.1 Keep participation, achievement and publication as separate operations (BP-ACTIVITY-PARTICIPATION-AC-001)', () => {
  it('BP-ACTIVITY-PARTICIPATION-AC-001: recording a participation and a result publishes no name, photo or label', async () => {
    const { store, result } = await recordParticipationAndResult();

    expect(result).toEqual({
      result_id: expect.any(String),
      version: 1,
      recognition: 'WITHHELD',
    });
    expectNoPublicProjection(store);
    expect(store.writtenModels()).toEqual([
      'activity_event_versions',
      'activity_events',
      'activity_participation_records',
      'activity_result_versions',
      'activity_results',
      'audit_logs',
    ]);
    for (const model of FOREIGN_AUTHORITY_MODELS) {
      expect(store.accessed.has(model)).toBe(false);
    }
    for (const model of [
      'activity_participation_records',
      'activity_results',
      'activity_result_versions',
    ]) {
      for (const row of store.rows(model)) {
        expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual(
          [],
        );
      }
    }
    for (const audit of store.rows('audit_logs')) {
      expect(JSON.stringify(audit.changes ?? {})).not.toContain(LEARNER_ID);
    }
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: consent revoked between review and publication denies the recognition publication', async () => {
    const { store, facts, services, result } =
      await recordParticipationAndResult();

    const reviewed = await facts.port.readConsent(
      SCOPE,
      LEARNER_ID,
      'activity_recognition',
    );
    expect(reviewed.state).toBe('GRANTED');
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'REVOKED');

    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, ACTOR, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(facts.port.readConsent).toHaveBeenLastCalledWith(
      SCOPE,
      LEARNER_ID,
      'activity_recognition',
    );
    expectNoPublicProjection(store);
    expect(store.rows('audit_logs').at(-1)).toMatchObject({
      action: 'activity.recognition.publish_refused',
      status: 'refused',
    });
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: neither the enrolment nor the result authorizes a photo; media needs its own consent', async () => {
    const { store, facts, services } = await recordParticipationAndResult();
    facts.setConsent(LEARNER_ID, 'activity_media', 'MISSING');

    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, ACTOR, {
          media_object_id: 'media-object-1',
          learner_id: LEARNER_ID,
          audience: GRANTED_AUDIENCE,
          intent_id: MEDIA_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expectNoPublicProjection(store);
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: only a separate publication under current consent and audience creates a minimized projection', async () => {
    const { store, services, result } = await recordParticipationAndResult();

    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, ACTOR, result.result_id, {
          audience: 'public',
          intent_id: 'intent-recognition-wide',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expectNoPublicProjection(store);

    const projection = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT },
    );

    expect(projection).toMatchObject({
      state: 'PUBLISHED',
      minimization: 'label_only',
    });
    const [row] = store.rows('activity_recognitions');
    expect(Object.keys(row).filter((k) => IDENTITY_KEY.test(k))).toEqual([]);
    expect(JSON.stringify(projection)).not.toMatch(IDENTITY_KEY);
    expect(store.rows('activity_media_publications')).toEqual([]);
  });
});
