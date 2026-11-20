import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  CHANGE_INTENT,
  CORRECT_INTENT,
  ENROL_INTENT,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  MEDIA_INTENT,
  OTHER_LEAF,
  PERIOD_ID,
  RECOGNITION_INTENT,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
  WITHDRAW_INTENT,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS,
  IDENTITY_KEY,
  JUDGMENT_KEY,
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * Feature 03 row proofs (FR-001..FR-006). Each case drives the real activities
 * services over an in-memory store; only the DB and the consent/custody/scan
 * facts port are test doubles.
 */

const MEDIA_OBJECT_ID = 'media-object-1';

async function world() {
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
      value: 'Won the round-robin',
      source_ref: 'coach-sheet-7',
      intent_id: RESULT_INTENT,
    },
  );
  return { store, facts, services, participation, event, result };
}

describe('feature 03 rows', () => {
  it('BP-ACTIVITY-PARTICIPATION-001 FR-001: withdrawing a recognition, a media publication or a participation each leaves the other records untouched', async () => {
    const { store, services, participation, result } = await world();
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
    const recognition = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT },
    );
    const media = await services.media.publish(SCOPE, ACTOR, {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: MEDIA_INTENT,
    });
    const privateBefore = [
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ];

    await services.recognition.withdraw(
      SCOPE,
      ACTOR,
      recognition.recognition_id,
      {
        reason: 'Guardian request',
        intent_id: 'intent-rec-withdraw',
      },
    );
    expect(store.rows('activity_recognitions')[0]).toMatchObject({
      state: 'WITHDRAWN',
      withdrawn_by: ACTOR,
      withdraw_reason: 'Guardian request',
    });
    expect([
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ]).toEqual(privateBefore);
    expect(store.rows('activity_media_publications')[0]).toMatchObject({
      id: media.media_publication_id,
      state: 'PUBLISHED',
    });
    expect(store.rows('activity_participation_records')[0]).toMatchObject({
      status: 'enrolled',
    });

    await services.media.withdraw(
      SCOPE,
      ACTOR,
      media.media_publication_id,
      'Guardian request',
      'intent-media-withdraw',
    );
    expect(store.rows('activity_recognitions')[0]).toMatchObject({
      state: 'WITHDRAWN',
    });
    expect(store.rows('activity_media_publications')[0]).toMatchObject({
      state: 'WITHDRAWN',
      media_object_id: MEDIA_OBJECT_ID,
    });

    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      participation.id,
      WITHDRAW_INTENT,
    );
    expect(store.rows('activity_media_publications')[0]).toMatchObject({
      state: 'WITHDRAWN',
    });
    expect([
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ]).toEqual(privateBefore);
  });

  it('BP-ACTIVITY-PARTICIPATION-001 FR-001: a later publication re-reads consent revoked after an earlier successful one and the earlier projection is not rewritten', async () => {
    const { store, facts, services, result } = await world();
    const first = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT },
    );
    const published = store.snapshot('activity_recognitions');
    const reads = facts.port.readConsent.mock.calls.length;

    facts.setConsent(LEARNER_ID, 'activity_recognition', 'REVOKED');
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, ACTOR, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: 'intent-recognition-02',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);

    expect(facts.port.readConsent.mock.calls.length).toBe(reads + 1);
    expect(store.snapshot('activity_recognitions')).toEqual(published);
    expect(first.state).toBe('PUBLISHED');
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-001 FR-002: consent for another purpose never satisfies participation consent and a refusal creates no enrolment', async () => {
    const store = seededStore();
    const facts = programmableFacts();
    const services = await buildActivityServices(store, facts);
    facts.setConsent(LEARNER_ID, 'activity_participation', 'MISSING');
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED');
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');

    expect(
      await domainCodeOf(
        services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
          learner_id: LEARNER_ID,
          period_id: PERIOD_ID,
          intent_id: ENROL_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_MISSING);
    expect(facts.port.readConsent).toHaveBeenCalledWith(
      SCOPE,
      LEARNER_ID,
      'activity_participation',
    );
    expect(store.rows('activity_participation_records')).toEqual([]);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-001 FR-002: unresolved custody or an ineligible learner each refuse enrolment with no participation row, and a replayed enrol intent leaves exactly one', async () => {
    const store = seededStore();
    const facts = programmableFacts();
    const services = await buildActivityServices(store, facts);
    const input = {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      intent_id: ENROL_INTENT,
    };

    facts.setCustody(LEARNER_ID, 'UNRESOLVED');
    expect(
      await domainCodeOf(
        services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, input),
      ),
    ).toBe(ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED);
    expect(store.rows('activity_participation_records')).toEqual([]);

    facts.setCustody(LEARNER_ID, 'RESOLVED');
    facts.setEligible(LEARNER_ID, false);
    expect(
      await domainCodeOf(
        services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, input),
      ),
    ).toBe(ErrorCode.ACTIVITY_NOT_ELIGIBLE);
    expect(store.rows('activity_participation_records')).toEqual([]);

    facts.setEligible(LEARNER_ID, true);
    const first = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      input,
    )) as { id: string };
    const replay = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      input,
    )) as { id: string };
    expect(replay.id).toBe(first.id);
    expect(store.rows('activity_participation_records')).toHaveLength(1);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-001 FR-002: withdrawing ends the participation with effective_to, never creates a judgment, and a second withdrawal intent is refused', async () => {
    const { store, services, participation } = await world();

    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      participation.id,
      WITHDRAW_INTENT,
    );

    const [row] = store.rows('activity_participation_records');
    expect(row).toMatchObject({ status: 'withdrawn' });
    expect(row.effective_to).toBeInstanceOf(Date);
    expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual([]);
    expect(
      await domainCodeOf(
        services.records.withdrawParticipation(
          SCOPE,
          ACTOR,
          participation.id,
          'intent-withdraw-02',
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_ALREADY_EXISTS);
    expect(store.rows('activity_participation_records')).toHaveLength(1);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-001 FR-003: scheduling creates no enrolment, consent, transport or publication row and a stale base version preserves the prior version', async () => {
    const store = seededStore();
    const facts = programmableFacts();
    const services = await buildActivityServices(store, facts);
    const guarded = [
      'activity_participation_records',
      'activity_recognitions',
      'activity_media_publications',
    ];
    const before = guarded.map((m) => store.snapshot(m));
    const event = await services.events.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      {
        intent_id: SCHEDULE_INTENT,
        starts_at: '2026-11-20T14:00:00Z',
        ends_at: '2026-11-20T15:00:00Z',
      },
    );
    expect(guarded.map((m) => store.snapshot(m))).toEqual(before);
    expect(facts.port.readConsent).not.toHaveBeenCalled();

    await services.events.changeEvent(SCOPE, ACTOR, event.event_id, {
      intent_id: CHANGE_INTENT,
      base_version: 1,
      starts_at: '2026-11-22T14:00:00Z',
      ends_at: '2026-11-22T15:00:00Z',
    });
    const versions = store.snapshot('activity_event_versions');
    expect(store.rows('activity_event_versions')).toHaveLength(2);

    expect(
      await domainCodeOf(
        services.events.changeEvent(SCOPE, ACTOR, event.event_id, {
          intent_id: 'intent-change-stale',
          base_version: 1,
          starts_at: '2026-11-24T14:00:00Z',
          ends_at: '2026-11-24T15:00:00Z',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_STALE_BASE_VERSION);
    expect(store.rows('activity_event_versions')).toHaveLength(2);
    expect(store.snapshot('activity_event_versions')).toEqual(versions);
    expect(guarded.map((m) => store.snapshot(m))).toEqual(before);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-001 FR-003: changing an event leaves enrolments untouched, reads no consent or custody and cannot be changed from a sibling leaf', async () => {
    const { store, facts, services, event } = await world();
    const enrolments = store.snapshot('activity_participation_records');
    facts.port.readConsent.mockClear();
    facts.port.readCustody.mockClear();

    const changed = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      event.event_id,
      {
        intent_id: CHANGE_INTENT,
        base_version: 1,
        starts_at: '2026-11-22T14:00:00Z',
        ends_at: '2026-11-22T15:00:00Z',
        location: 'Field B',
      },
    );

    expect(changed).toMatchObject({ version: 2 });
    expect(store.snapshot('activity_participation_records')).toEqual(
      enrolments,
    );
    expect(facts.port.readConsent).not.toHaveBeenCalled();
    expect(facts.port.readCustody).not.toHaveBeenCalled();
    for (const model of FOREIGN_AUTHORITY_MODELS) {
      expect(store.accessed.has(model)).toBe(false);
    }
    await expect(
      services.events.changeEvent(OTHER_LEAF, ACTOR, event.event_id, {
        intent_id: 'intent-change-sibling',
        base_version: 2,
        starts_at: '2026-11-23T14:00:00Z',
        ends_at: '2026-11-23T15:00:00Z',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.rows('activity_event_versions')).toHaveLength(2);
  });

  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-001 FR-004: replaying a result intent records one attributable version and a sibling leaf cannot correct it', async () => {
    const { store, facts, services, participation, event, result } =
      await world();
    facts.setCorrector(ACTOR);
    expect(store.rows('activity_recognitions')).toEqual([]);
    for (const model of ['activity_results', 'activity_result_versions']) {
      for (const row of store.rows(model)) {
        expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual(
          [],
        );
      }
    }

    const replay = await services.results.recordResult(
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

    expect(replay.result_id).toBe(result.result_id);
    expect(store.rows('activity_result_versions')).toEqual([
      expect.objectContaining({
        version: 1,
        source_ref: 'coach-sheet-7',
        recorded_by: ACTOR,
      }),
    ]);
    await expect(
      services.corrections.correctResult(OTHER_LEAF, ACTOR, result.result_id, {
        base_version: 1,
        value: 'Tampered',
        source_ref: 'coach-sheet-8',
        reason: 'Cross leaf attempt',
        intent_id: CORRECT_INTENT,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(store.rows('activity_result_versions')).toHaveLength(1);

    const versions = store.snapshot('activity_result_versions');
    const correction = {
      value: 'Corrected',
      source_ref: 'coach-sheet-9',
      reason: 'Typo',
    };
    expect(
      await domainCodeOf(
        services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
          ...correction,
          base_version: 0,
          intent_id: 'intent-correct-stale',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_STALE_SOURCE);
    expect(store.snapshot('activity_result_versions')).toEqual(versions);

    expect(
      await domainCodeOf(
        services.corrections.correctResult(
          SCOPE,
          'actor-not-corrector',
          result.result_id,
          {
            ...correction,
            base_version: 1,
            intent_id: 'intent-correct-other',
          },
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);
    expect(store.snapshot('activity_result_versions')).toEqual(versions);

    await services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
      ...correction,
      base_version: 1,
      intent_id: CORRECT_INTENT,
    });
    const rows = store.rows('activity_result_versions');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ version: 1, source_ref: 'coach-sheet-7' });
    expect(store.rows('activity_recognitions')).toEqual([]);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-001 FR-005: a published projection carries no identity, a missing consent denies it and replay returns the same projection', async () => {
    const { store, facts, services, result } = await world();
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'MISSING');
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, ACTOR, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(store.rows('activity_recognitions')).toEqual([]);

    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');
    const input = { audience: GRANTED_AUDIENCE, intent_id: RECOGNITION_INTENT };
    const first = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      input,
    );
    const replay = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      input,
    );

    expect(replay).toMatchObject({ recognition_id: first.recognition_id });
    const rows = store.rows('activity_recognitions');
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).filter((k) => IDENTITY_KEY.test(k))).toEqual(
      [],
    );
    expect(rows[0]).toMatchObject({ minimization: 'label_only' });
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-001 FR-006: a denied publication keeps every private record and a replayed publish yields one publication for one object', async () => {
    const { store, facts, services } = await world();
    const evidence = [
      store.snapshot('activity_participation_records'),
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ];
    facts.setScan(MEDIA_OBJECT_ID, 'INFECTED');
    const input = {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: MEDIA_INTENT,
    };

    expect(
      await domainCodeOf(services.media.publish(SCOPE, ACTOR, input)),
    ).toBe(ErrorCode.ACTIVITY_SCAN_UNUSABLE);
    expect(store.rows('activity_media_publications')).toEqual([]);

    facts.setScan(MEDIA_OBJECT_ID, 'USABLE');
    facts.setConsent(LEARNER_ID, 'activity_media', 'REVOKED');
    expect(
      await domainCodeOf(services.media.publish(SCOPE, ACTOR, input)),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(store.rows('activity_media_publications')).toEqual([]);
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, ACTOR, {
          ...input,
          audience: 'whole-internet',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(store.rows('activity_media_publications')).toEqual([]);
    expect([
      store.snapshot('activity_participation_records'),
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ]).toEqual(evidence);

    const first = await services.media.publish(SCOPE, ACTOR, input);
    const replay = await services.media.publish(SCOPE, ACTOR, input);

    expect(replay).toEqual(first);
    expect(store.rows('activity_media_publications')).toHaveLength(1);
    expect([
      store.snapshot('activity_participation_records'),
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ]).toEqual(evidence);
  });
});
