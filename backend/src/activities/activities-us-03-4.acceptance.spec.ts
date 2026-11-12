import { DomainException } from '../common/errors/domain.exception';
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
  FOREIGN_AUTHORITY_MODELS,
  JUDGMENT_KEY,
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * US-03.4 acceptance (BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001,
 * BP-ACTIVITY-ACHIEVEMENT-RECORD-001). Exercises FR-004 (private, attributable,
 * versioned result; correction only by the LB-07 configured corrector and only
 * against the current source) through ActivitiesResultsService and
 * ActivitiesResultCorrectionService.
 */

const OTHER_STAFF = 'actor-coordinator-2';

async function recorded() {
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
  return { store, facts, services, participation, event, result };
}

const correction = (
  base_version: number,
  intent_id: string,
  value: string,
) => ({
  base_version,
  value,
  source_ref: 'coach-sheet-8',
  reason: 'Sheet transcription error',
  intent_id,
});

describe('US-03.4 Record an attributable result or achievement (BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001)', () => {
  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: a recorded result is private and attributable and creates no recognition or merit/conduct label', async () => {
    const { store, result } = await recorded();

    expect(result).toMatchObject({ version: 1, recognition: 'WITHHELD' });
    expect(store.rows('activity_result_versions')).toEqual([
      expect.objectContaining({
        result_id: result.result_id,
        version: 1,
        value: 'Completed round 3',
        source_ref: 'coach-sheet-7',
        recorded_by: ACTOR,
      }),
    ]);
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
    for (const model of [
      'activity_results',
      'activity_result_versions',
      'activity_participation_records',
    ]) {
      for (const row of store.rows(model)) {
        expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual(
          [],
        );
      }
    }
    for (const model of FOREIGN_AUTHORITY_MODELS) {
      expect(store.accessed.has(model)).toBe(false);
    }
  });

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: a stale-source correction is refused, the configured-actor correction succeeds and both versions remain', async () => {
    const { store, facts, services, result } = await recorded();
    facts.setCorrector(ACTOR);
    const v1 = store.snapshot('activity_result_versions')[0];

    const corrected = await services.corrections.correctResult(
      SCOPE,
      ACTOR,
      result.result_id,
      correction(1, CORRECT_INTENT, 'Completed round 4'),
    );
    const stale = await services.corrections
      .correctResult(
        SCOPE,
        ACTOR,
        result.result_id,
        correction(1, 'intent-correct-stale', 'Completed round 5'),
      )
      .catch((error: unknown) => error);

    expect(corrected).toEqual({
      result_id: result.result_id,
      version: 2,
      corrects_version: 1,
    });
    expect((stale as DomainException).code).toBe(
      ErrorCode.ACTIVITY_STALE_SOURCE,
    );
    expect((stale as DomainException).getResponse()).toMatchObject({
      details: { current_version: 2 },
    });
    const versions = store.snapshot('activity_result_versions');
    expect(versions.map((v) => v.version)).toEqual([1, 2]);
    expect(versions[0]).toEqual(v1);
    expect(versions[1]).toMatchObject({
      corrects_version: 1,
      value: 'Completed round 4',
      reason: 'Sheet transcription error',
      recorded_by: ACTOR,
    });
    expect(versions.some((v) => v.value === 'Completed round 5')).toBe(false);
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => String(a.action).startsWith('activity.result'))
        .map((a) => [a.action, a.status]),
    ).toEqual([
      ['activity.result.recorded', 'success'],
      ['activity.result.corrected', 'success'],
      ['activity.result.correction_refused', 'refused'],
    ]);
  });

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: correction requires the configured actor; none is defaulted (LB-07)', async () => {
    const { store, facts, services, result } = await recorded();

    expect(
      await domainCodeOf(
        services.corrections.correctResult(
          SCOPE,
          ACTOR,
          result.result_id,
          correction(1, 'intent-correct-unset', 'Completed round 4'),
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);

    facts.setCorrector(ACTOR);
    expect(
      await domainCodeOf(
        services.corrections.correctResult(
          SCOPE,
          OTHER_STAFF,
          result.result_id,
          correction(1, 'intent-correct-other', 'Completed round 4'),
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);
    expect(store.rows('activity_result_versions')).toHaveLength(1);

    await services.corrections.correctResult(
      SCOPE,
      ACTOR,
      result.result_id,
      correction(1, CORRECT_INTENT, 'Completed round 4'),
    );
    expect(
      store.rows('activity_result_versions').map((v) => v.version),
    ).toEqual([1, 2]);
    expect(store.rows('activity_recognitions')).toEqual([]);
  });

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: a withdrawn participant cannot receive a new result', async () => {
    const { store, services, participation, event } = await recorded();
    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      participation.id,
      'intent-withdraw-01',
    );

    expect(
      await domainCodeOf(
        services.results.recordResult(SCOPE, ACTOR, event.event_id, {
          participation_id: participation.id,
          value: 'Late entry',
          source_ref: 'coach-sheet-9',
          intent_id: 'intent-result-02',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_NOT_PARTICIPANT);
    expect(store.rows('activity_results')).toHaveLength(1);
  });
});
