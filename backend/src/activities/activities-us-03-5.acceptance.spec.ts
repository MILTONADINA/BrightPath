import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  ENROL_INTENT,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  PERIOD_ID,
  RECOGNITION_INTENT,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  IDENTITY_KEY,
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * US-03.5 acceptance (BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001,
 * BP-ACTIVITY-RECOGNITION-PUBLISH-001). Exercises FR-004 (private result) and
 * FR-005 (minimized recognition projection under current consent; attributable
 * withdrawal that never rewrites the result) through ActivitiesRecognitionService.
 */

const PUBLISHER = 'actor-publisher-1';

async function privateResult() {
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
  });
  const result = await services.results.recordResult(
    SCOPE,
    ACTOR,
    event.event_id,
    {
      participation_id: participation.id,
      value: 'First place, under-13 chess',
      source_ref: 'coach-sheet-7',
      intent_id: RESULT_INTENT,
    },
  );
  return { store, facts, services, result };
}

const resultEvidence = (store: ReturnType<typeof seededStore>) => ({
  results: store.snapshot('activity_results'),
  versions: store.snapshot('activity_result_versions'),
});

describe('US-03.5 Publish or withdraw one public recognition projection (BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001)', () => {
  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: a result remains private while recognition is withheld', async () => {
    const { store, facts, services, result } = await privateResult();
    expect(result.recognition).toBe('WITHHELD');
    expect(store.rows('activity_recognitions')).toEqual([]);

    facts.setConsent(LEARNER_ID, 'activity_recognition', 'MISSING');
    const before = resultEvidence(store);
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);

    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(resultEvidence(store)).toEqual(before);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: publication minimizes identity and verifies current consent at execution', async () => {
    const { store, facts, services, result } = await privateResult();
    const before = resultEvidence(store);

    const projection = await services.recognition.publish(
      SCOPE,
      PUBLISHER,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT },
    );

    expect(projection).toEqual({
      recognition_id: expect.any(String),
      state: 'PUBLISHED',
      minimization: 'label_only',
    });
    expect(JSON.stringify(projection)).not.toMatch(IDENTITY_KEY);
    expect(facts.port.readConsent).toHaveBeenLastCalledWith(
      SCOPE,
      LEARNER_ID,
      'activity_recognition',
    );
    const [row] = store.rows('activity_recognitions');
    expect(row).toMatchObject({
      result_id: result.result_id,
      state: 'PUBLISHED',
      audience: GRANTED_AUDIENCE,
      minimization: 'label_only',
      consent_ref: expect.stringContaining('activity_recognition'),
      published_by: PUBLISHER,
    });
    expect(Object.keys(row).filter((k) => IDENTITY_KEY.test(k))).toEqual([]);
    expect(resultEvidence(store)).toEqual(before);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: a widened audience is refused even under granted consent', async () => {
    const { store, services, result } = await privateResult();

    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: 'public-website',
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(store.rows('activity_recognitions')).toEqual([]);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: withdrawal is attributable and leaves the result row unchanged', async () => {
    const { store, services, result } = await privateResult();
    const published = await services.recognition.publish(
      SCOPE,
      PUBLISHER,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT },
    );
    const before = resultEvidence(store);

    const withdrawn = await services.recognition.withdraw(
      SCOPE,
      PUBLISHER,
      published.recognition_id,
      { reason: 'Guardian request', intent_id: 'intent-recognition-withdraw' },
    );
    const replayed = await services.recognition.withdraw(
      SCOPE,
      PUBLISHER,
      published.recognition_id,
      { reason: 'Guardian request', intent_id: 'intent-recognition-withdraw' },
    );

    expect(withdrawn).toEqual({
      recognition_id: published.recognition_id,
      state: 'WITHDRAWN',
    });
    expect(replayed).toEqual(withdrawn);
    expect(store.rows('activity_recognitions')).toEqual([
      expect.objectContaining({
        id: published.recognition_id,
        state: 'WITHDRAWN',
        withdrawn_by: PUBLISHER,
        withdraw_reason: 'Guardian request',
        withdraw_intent_id: 'intent-recognition-withdraw',
        published_by: PUBLISHER,
      }),
    ]);
    expect(resultEvidence(store)).toEqual(before);
    expect(store.rows('audit_logs').at(-1)).toMatchObject({
      action: 'activity.recognition.withdrawn',
      user_id: PUBLISHER,
      resource_id: published.recognition_id,
      status: 'success',
    });
    expect(
      await domainCodeOf(
        services.recognition.withdraw(
          SCOPE,
          PUBLISHER,
          published.recognition_id,
          {
            reason: 'Again',
            intent_id: 'intent-recognition-withdraw-2',
          },
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_ALREADY_EXISTS);
  });
});
