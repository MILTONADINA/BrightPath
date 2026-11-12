import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ACTIVITY_ID,
  ACTOR,
  ENROL_INTENT,
  LEARNER_ID,
  OTHER_LEAF,
  PERIOD_ID,
  SCOPE,
  WITHDRAW_INTENT,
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
 * US-03.2 acceptance (BP-ACTIVITY-PARTICIPATION-RECORD-AC-001,
 * BP-ACTIVITY-PARTICIPATION-RECORD-001). Exercises FR-002 (consented
 * participation), FR-008 (leaf predicates) and FR-009 (replay-safe enrolment and
 * withdrawal) through ActivitiesRecordsService.
 */

const enrol = {
  learner_id: LEARNER_ID,
  period_id: PERIOD_ID,
  intent_id: ENROL_INTENT,
};

async function setup() {
  const store = seededStore();
  const facts = programmableFacts();
  const services = await buildActivityServices(store, facts);
  return { store, facts, services };
}

describe("US-03.2 Record one learner's consented participation (BP-ACTIVITY-PARTICIPATION-RECORD-AC-001)", () => {
  it.each([
    [
      'missing consent',
      (f: ReturnType<typeof programmableFacts>) =>
        f.setConsent(LEARNER_ID, 'activity_participation', 'MISSING'),
      ErrorCode.ACTIVITY_CONSENT_MISSING,
    ],
    [
      'revoked consent',
      (f: ReturnType<typeof programmableFacts>) =>
        f.setConsent(LEARNER_ID, 'activity_participation', 'REVOKED'),
      ErrorCode.ACTIVITY_CONSENT_MISSING,
    ],
    [
      'unresolved custody',
      (f: ReturnType<typeof programmableFacts>) =>
        f.setCustody(LEARNER_ID, 'UNRESOLVED'),
      ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED,
    ],
    [
      'an ineligible learner',
      (f: ReturnType<typeof programmableFacts>) =>
        f.setEligible(LEARNER_ID, false),
      ErrorCode.ACTIVITY_NOT_ELIGIBLE,
    ],
  ])(
    'BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: %s refuses participation with a typed code and records no enrolment',
    async (_label, arrange, code) => {
      const { store, facts, services } = await setup();
      arrange(facts);

      expect(
        await domainCodeOf(
          services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
        ),
      ).toBe(code);
      expect(store.rows('activity_participation_records')).toEqual([]);
      expect(store.writtenModels()).toEqual(['audit_logs']);
      expect(store.rows('audit_logs')).toEqual([
        expect.objectContaining({
          action: 'activity.participation.refused',
          status: 'refused',
          changes: expect.objectContaining({ code }),
        }),
      ]);
    },
  );

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: a refused learner whose facts later hold can enrol with a fresh read (no cached refusal)', async () => {
    const { store, facts, services } = await setup();
    facts.setConsent(LEARNER_ID, 'activity_participation', 'MISSING');
    await domainCodeOf(
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
    );

    facts.setConsent(LEARNER_ID, 'activity_participation', 'GRANTED');
    await services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol);

    expect(store.rows('activity_participation_records')).toHaveLength(1);
    expect(facts.port.readConsent).toHaveBeenCalledTimes(2);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: replaying the same intent yields exactly one enrolment', async () => {
    const { store, services } = await setup();

    const first = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrol,
    )) as { id: string };
    const replay = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrol,
    )) as { id: string };
    const [concurrentA, concurrentB] = (await Promise.all([
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
    ])) as Array<{ id: string }>;

    expect(replay.id).toBe(first.id);
    expect(concurrentA.id).toBe(first.id);
    expect(concurrentB.id).toBe(first.id);
    const rows = store.rows('activity_participation_records');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      status: 'enrolled',
      intent_id: ENROL_INTENT,
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
    });
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.action === 'activity.participation.recorded'),
    ).toHaveLength(1);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: the same intent for a different learner is a conflict, not a second enrolment', async () => {
    const { store, services } = await setup();
    await services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol);

    expect(
      await domainCodeOf(
        services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
          ...enrol,
          learner_id: 'learner-2',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_INTENT_CONFLICT);
    expect(store.rows('activity_participation_records')).toHaveLength(1);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: withdrawal ends the participation and fabricates no conduct or ability judgment', async () => {
    const { store, services } = await setup();
    const row = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrol,
    )) as { id: string };

    const withdrawn = await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      row.id,
      WITHDRAW_INTENT,
    );
    const replayed = await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      row.id,
      WITHDRAW_INTENT,
    );

    expect(withdrawn).toMatchObject({ id: row.id, status: 'withdrawn' });
    expect(replayed).toMatchObject({ id: row.id, status: 'withdrawn' });
    const [stored] = store.rows('activity_participation_records');
    expect(stored).toMatchObject({
      status: 'withdrawn',
      withdraw_intent_id: WITHDRAW_INTENT,
    });
    expect(stored.effective_to).toBeInstanceOf(Date);
    expect(Object.keys(stored).filter((k) => JUDGMENT_KEY.test(k))).toEqual([]);
    expect(store.writtenModels()).toEqual([
      'activity_participation_records',
      'audit_logs',
    ]);
    for (const model of [
      'activity_results',
      'activity_result_versions',
      'activity_recognitions',
      'activity_media_publications',
      ...FOREIGN_AUTHORITY_MODELS,
    ]) {
      expect(store.rows(model)).toEqual([]);
    }
    expect(store.rows('audit_logs').map((a) => a.action)).toEqual([
      'activity.participation.recorded',
      'activity.participation.withdrawn',
    ]);
    expect(
      await domainCodeOf(
        services.records.withdrawParticipation(
          SCOPE,
          ACTOR,
          row.id,
          'intent-withdraw-02',
        ),
      ),
    ).toBe(ErrorCode.RESOURCE_ALREADY_EXISTS);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: a sibling school leaf cannot enrol into or withdraw the first leaf participation', async () => {
    const { store, facts, services } = await setup();
    const row = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrol,
    )) as { id: string };
    facts.port.readConsent.mockClear();

    await expect(
      services.records.enrolLearner(OTHER_LEAF, ACTOR, ACTIVITY_ID, {
        ...enrol,
        intent_id: 'intent-enrol-sibling',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      services.records.withdrawParticipation(
        OTHER_LEAF,
        ACTOR,
        row.id,
        WITHDRAW_INTENT,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(facts.port.readConsent).not.toHaveBeenCalled();
    expect(store.rows('activity_participation_records')).toEqual([
      expect.objectContaining({ id: row.id, status: 'enrolled' }),
    ]);
  });
});
