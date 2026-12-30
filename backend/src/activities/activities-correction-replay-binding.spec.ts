import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  CORRECT_INTENT,
  ENROL_INTENT,
  LEARNER_ID,
  PERIOD_ID,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * API_DESIGN_SPEC.md:38: an idempotency key is bound to the actor, the scope
 * and the effect-defining digest. A correction replay answers the first
 * correction only for the same actor and the same body (base_version, value,
 * source_ref, reason, result); anything else is ACTIVITY_INTENT_CONFLICT.
 */
const OTHER_STAFF = 'actor-coordinator-2';
const body = {
  base_version: 1,
  value: 'Completed round 4',
  source_ref: 'coach-sheet-8',
  reason: 'Sheet transcription error',
  intent_id: CORRECT_INTENT,
};

async function corrected() {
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
      value: 'Completed round 3',
      source_ref: 'coach-sheet-7',
      intent_id: RESULT_INTENT,
    },
  );
  facts.setCorrector(ACTOR);
  const first = await services.corrections.correctResult(
    SCOPE,
    ACTOR,
    result.result_id,
    body,
  );
  return { store, services, result, first };
}

describe('feature 03 FR-004 correction replay is bound to actor and body', () => {
  it('the same actor and body replays the first correction without a second version', async () => {
    const { store, services, result, first } = await corrected();
    await expect(
      services.corrections.correctResult(SCOPE, ACTOR, result.result_id, body),
    ).resolves.toEqual(first);
    expect(store.rows('activity_result_versions')).toHaveLength(2);
  });

  it.each([
    ['base_version', { base_version: 2 }],
    ['value', { value: 'Completed round 9' }],
    ['source_ref', { source_ref: 'coach-sheet-9' }],
    ['reason', { reason: 'A different reason' }],
  ])(
    'a replay with another %s is the intent conflict',
    async (_name, change) => {
      const { store, services, result } = await corrected();
      expect(
        await domainCodeOf(
          services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
            ...body,
            ...change,
          }),
        ),
      ).toBe(ErrorCode.ACTIVITY_INTENT_CONFLICT);
      expect(store.rows('activity_result_versions')).toHaveLength(2);
    },
  );

  it('a replay by another actor is the intent conflict', async () => {
    const { services, result } = await corrected();
    expect(
      await domainCodeOf(
        services.corrections.correctResult(
          SCOPE,
          OTHER_STAFF,
          result.result_id,
          body,
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_INTENT_CONFLICT);
  });
});
