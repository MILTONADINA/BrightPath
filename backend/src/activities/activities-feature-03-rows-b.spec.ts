import { readFileSync } from 'fs';
import { join } from 'path';
import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { EFFECT_CARDINALITY_KEY } from './activities-operations';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesEventScheduleController } from './activities-event-schedule.controller';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import {
  EnrolParticipationDto,
  PublishMediaDto,
} from './dto/activity-records.dto';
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
  OTHER_TENANT,
  PERIOD_ID,
  RECOGNITION_INTENT,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
  WITHDRAW_INTENT,
} from './testing/activities-behaviour.fixtures';
import {
  buildActivityServices,
  domainCodeOf,
  inMemoryActivityStore,
  programmableFacts,
} from './testing/activities-us-acceptance.fixtures';

/**
 * Feature 03 row proofs (FR-008..FR-010). The real activities services run over
 * an in-memory store; only the DB and the consent/custody/scan facts port are
 * test doubles.
 */

const RECORD_MODELS = [
  'activity_participation_records',
  'activity_events',
  'activity_event_versions',
  'activity_results',
  'activity_result_versions',
  'activity_recognitions',
  'activity_media_publications',
] as const;
const MEDIA_OBJECT_ID = 'media-object-1';
const OTHER_ACTOR = 'actor-coordinator-2';

async function world() {
  const store = inMemoryActivityStore({
    extra_curricular_activities: [
      {
        id: ACTIVITY_ID,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      },
      {
        id: 'activity-sibling',
        tenant_id: OTHER_LEAF.tenantId,
        organization_id: OTHER_LEAF.organizationId,
      },
      {
        id: 'activity-foreign',
        tenant_id: OTHER_TENANT.tenantId,
        organization_id: OTHER_TENANT.organizationId,
      },
    ],
  });
  const facts = programmableFacts();
  const services = await buildActivityServices(store, facts);
  const enrol = {
    learner_id: LEARNER_ID,
    period_id: PERIOD_ID,
    intent_id: ENROL_INTENT,
  };
  const participation = (await services.records.enrolLearner(
    SCOPE,
    ACTOR,
    ACTIVITY_ID,
    enrol,
  )) as { id: string };
  const schedule = {
    intent_id: SCHEDULE_INTENT,
    starts_at: '2026-11-20T14:00:00Z',
    ends_at: '2026-11-20T15:00:00Z',
  };
  const event = await services.events.scheduleEvent(
    SCOPE,
    ACTOR,
    ACTIVITY_ID,
    schedule,
  );
  const resultInput = {
    participation_id: participation.id,
    value: 'Won the round-robin',
    source_ref: 'coach-sheet-7',
    intent_id: RESULT_INTENT,
  };
  const result = await services.results.recordResult(
    SCOPE,
    ACTOR,
    event.event_id,
    resultInput,
  );
  return {
    store,
    facts,
    services,
    participation,
    event,
    result,
    enrol,
    schedule,
    resultInput,
  };
}

function snapshotAll(store: ReturnType<typeof inMemoryActivityStore>) {
  return [...RECORD_MODELS, 'audit_logs'].map((m) => store.snapshot(m));
}

describe('feature 03 rows FR-008..FR-010', () => {
  it('INV-TENANCY-001 FR-008: every row carries the tenant and leaf and a sibling leaf or foreign tenant can reach no activity, event, result, publication or participation', async () => {
    const { store, facts, services, participation, event, result } =
      await world();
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
    for (const model of RECORD_MODELS) {
      const rows = store.rows(model);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row).toMatchObject({
          tenant_id: SCOPE.tenantId,
          organization_id: SCOPE.organizationId,
        });
      }
    }
    const audits = store.rows('audit_logs');
    expect(audits.length).toBeGreaterThan(0);
    for (const row of audits) {
      expect(row).toMatchObject({
        tenant_id: SCOPE.tenantId,
        school_id: SCOPE.organizationId,
      });
    }

    facts.setCorrector(ACTOR);
    const before = snapshotAll(store);
    for (const foreign of [OTHER_LEAF, OTHER_TENANT]) {
      const attempts: Array<() => Promise<unknown>> = [
        () =>
          services.records.enrolLearner(foreign, ACTOR, ACTIVITY_ID, {
            learner_id: LEARNER_ID,
            period_id: 'term-2',
            intent_id: 'intent-foreign-01',
          }),
        () =>
          services.events.scheduleEvent(foreign, ACTOR, ACTIVITY_ID, {
            intent_id: 'intent-foreign-02',
            starts_at: '2026-12-01T14:00:00Z',
            ends_at: '2026-12-01T15:00:00Z',
          }),
        () =>
          services.events.changeEvent(foreign, ACTOR, event.event_id, {
            intent_id: 'intent-foreign-03',
            base_version: 1,
            starts_at: '2026-12-02T14:00:00Z',
            ends_at: '2026-12-02T15:00:00Z',
          }),
        () =>
          services.results.recordResult(foreign, ACTOR, event.event_id, {
            participation_id: participation.id,
            value: 'Forged',
            source_ref: 'sheet-x',
            intent_id: 'intent-foreign-04',
          }),
        () =>
          services.corrections.correctResult(foreign, ACTOR, result.result_id, {
            base_version: 1,
            value: 'Forged',
            source_ref: 'sheet-x',
            reason: 'cross scope',
            intent_id: 'intent-foreign-05',
          }),
        () =>
          services.records.withdrawParticipation(
            foreign,
            ACTOR,
            participation.id,
            'intent-foreign-06',
          ),
        () =>
          services.recognition.withdraw(
            foreign,
            ACTOR,
            recognition.recognition_id,
            { reason: 'cross scope', intent_id: 'intent-foreign-07' },
          ),
        () =>
          services.media.withdraw(
            foreign,
            ACTOR,
            media.media_publication_id,
            'cross scope',
            'intent-foreign-08',
          ),
      ];
      for (const attempt of attempts) {
        await expect(attempt()).rejects.toBeInstanceOf(NotFoundException);
      }
    }
    expect(snapshotAll(store)).toEqual(before);
  });

  it('INV-CONC-002 INV-CONC-008 FR-009 NOT_PROVEN (no activity handler declares the catalogue_operation_id contract: the shared IdempotencyInterceptor binds the key to tenant, method+path, actor/scope and the body digest but the catalogue operation id facet is added only by @DurableMutation, which no activity handler uses, and no activity operation is admitted by the release catalogue or profile, so the required catalogue_operation_id binding is a release-catalogue/profile decision): every mutating activity controller declares ZERO_OR_ONE and a replay is bound to actor, scope and effect digest', async () => {
    for (const controller of [
      ActivitiesRecordsController,
      ActivitiesEventScheduleController,
      ActivitiesResultsController,
      ActivitiesPublicationsController,
    ]) {
      expect(Reflect.getMetadata(EFFECT_CARDINALITY_KEY, controller)).toBe(
        'ZERO_OR_ONE',
      );
    }
    const { store, facts, services, participation, event, result, enrol } =
      await world();
    facts.setCorrector(ACTOR);
    const recognitionInput = {
      audience: GRANTED_AUDIENCE,
      intent_id: RECOGNITION_INTENT,
    };
    const mediaInput = {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: MEDIA_INTENT,
    };
    const recognition = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      recognitionInput,
    );
    const media = await services.media.publish(SCOPE, ACTOR, mediaInput);
    const correction = {
      base_version: 1,
      value: 'Corrected',
      source_ref: 'coach-sheet-9',
      reason: 'Typo',
      intent_id: CORRECT_INTENT,
    };
    await services.corrections.correctResult(
      SCOPE,
      ACTOR,
      result.result_id,
      correction,
    );
    await services.events.changeEvent(SCOPE, ACTOR, event.event_id, {
      intent_id: CHANGE_INTENT,
      base_version: 1,
      starts_at: '2026-11-22T14:00:00Z',
      ends_at: '2026-11-22T15:00:00Z',
    });
    const second = await services.events.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      {
        intent_id: 'intent-schedule-02',
        starts_at: '2026-11-25T14:00:00Z',
        ends_at: '2026-11-25T15:00:00Z',
      },
    );
    const committed = snapshotAll(store);
    const writes = store.writes.length;

    // Exact replays return the original effect and write nothing.
    expect(
      await services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
    ).toMatchObject({ id: participation.id });
    expect(
      await services.recognition.publish(
        SCOPE,
        ACTOR,
        result.result_id,
        recognitionInput,
      ),
    ).toMatchObject({ recognition_id: recognition.recognition_id });
    expect(await services.media.publish(SCOPE, ACTOR, mediaInput)).toEqual(
      media,
    );
    expect(store.writes).toHaveLength(writes);
    expect(snapshotAll(store)).toEqual(committed);

    // The same intent with another effect digest, actor or target is refused.
    const conflicts: Array<() => Promise<unknown>> = [
      () =>
        services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
          ...enrol,
          period_id: 'term-9',
        }),
      () =>
        services.records.enrolLearner(SCOPE, OTHER_ACTOR, ACTIVITY_ID, enrol),
      () =>
        services.events.scheduleEvent(SCOPE, ACTOR, ACTIVITY_ID, {
          intent_id: SCHEDULE_INTENT,
          starts_at: '2026-11-21T14:00:00Z',
          ends_at: '2026-11-21T15:00:00Z',
        }),
      () =>
        services.events.scheduleEvent(SCOPE, OTHER_ACTOR, ACTIVITY_ID, {
          intent_id: SCHEDULE_INTENT,
          starts_at: '2026-11-20T14:00:00Z',
          ends_at: '2026-11-20T15:00:00Z',
        }),
      () =>
        services.events.changeEvent(SCOPE, ACTOR, second.event_id, {
          intent_id: CHANGE_INTENT,
          base_version: 1,
          starts_at: '2026-11-22T14:00:00Z',
          ends_at: '2026-11-22T15:00:00Z',
        }),
      () =>
        services.results.recordResult(SCOPE, ACTOR, event.event_id, {
          participation_id: participation.id,
          value: 'Lost every round',
          source_ref: 'coach-sheet-7',
          intent_id: RESULT_INTENT,
        }),
      () =>
        services.results.recordResult(SCOPE, OTHER_ACTOR, event.event_id, {
          participation_id: participation.id,
          value: 'Won the round-robin',
          source_ref: 'coach-sheet-7',
          intent_id: RESULT_INTENT,
        }),
      () =>
        services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
          ...correction,
          value: 'Another value',
        }),
      () =>
        services.recognition.publish(SCOPE, ACTOR, result.result_id, {
          ...recognitionInput,
          audience: 'whole-internet',
        }),
      () =>
        services.recognition.publish(
          SCOPE,
          OTHER_ACTOR,
          result.result_id,
          recognitionInput,
        ),
      () =>
        services.media.publish(SCOPE, ACTOR, {
          ...mediaInput,
          audience: 'whole-internet',
        }),
      () => services.media.publish(SCOPE, OTHER_ACTOR, mediaInput),
    ];
    for (const attempt of conflicts) {
      expect(await domainCodeOf(attempt())).toBe(
        ErrorCode.ACTIVITY_INTENT_CONFLICT,
      );
    }
    expect(store.writes).toHaveLength(writes);
    expect(snapshotAll(store)).toEqual(committed);
  });

  it('INV-CONC-002 INV-CONC-008 FR-009 NOT_PROVEN (no activity handler declares the catalogue_operation_id contract: the shared IdempotencyInterceptor binds the key to tenant, method+path, actor/scope and the body digest but the catalogue operation id facet is added only by @DurableMutation, which no activity handler uses, and no activity operation is admitted by the release catalogue or profile, so the required catalogue_operation_id binding is a release-catalogue/profile decision): two concurrent enrolments with one intent reserve the marker with the effect and leave exactly one participation and one audit fact', async () => {
    const store = inMemoryActivityStore({
      extra_curricular_activities: [
        {
          id: ACTIVITY_ID,
          tenant_id: SCOPE.tenantId,
          organization_id: SCOPE.organizationId,
        },
      ],
    });
    const services = await buildActivityServices(store, programmableFacts());
    const input = {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      intent_id: ENROL_INTENT,
    };

    const [first, second] = (await Promise.all([
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, input),
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, input),
    ])) as Array<{ id: string }>;

    expect(second.id).toBe(first.id);
    expect(store.rows('activity_participation_records')).toEqual([
      expect.objectContaining({ id: first.id, intent_id: ENROL_INTENT }),
    ]);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.action === 'activity.participation.recorded'),
    ).toHaveLength(1);
    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      first.id,
      WITHDRAW_INTENT,
    );
    const withdrawn = store.snapshot('activity_participation_records');
    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      first.id,
      WITHDRAW_INTENT,
    );
    expect(store.snapshot('activity_participation_records')).toEqual(withdrawn);
  });

  it('INV-SEC-004 INV-SEC-005 FR-010: client-supplied role, scope, consent state and audience are rejected by the DTO and never used as authority by the service', async () => {
    const pipe = new BrightPathValidationPipe();
    const rejected = async (value: object, metatype: new () => object) => {
      try {
        await pipe.transform(value, { type: 'body', metatype });
      } catch (error) {
        return error;
      }
      throw new Error('expected the DTO to reject the body');
    };
    const baseEnrol = {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      intent_id: ENROL_INTENT,
    };
    for (const forged of [
      { organization_id: OTHER_LEAF.organizationId },
      { tenant_id: OTHER_TENANT.tenantId },
      { role: 'admin' },
      { consent_state: 'GRANTED' },
    ]) {
      await rejected({ ...baseEnrol, ...forged }, EnrolParticipationDto);
    }
    await rejected(
      {
        media_object_id: MEDIA_OBJECT_ID,
        learner_id: LEARNER_ID,
        audience: GRANTED_AUDIENCE,
        intent_id: MEDIA_INTENT,
        granted_audience: 'whole-internet',
      },
      PublishMediaDto,
    );

    const { store, facts, services } = await (async () => {
      const w = await world();
      return w;
    })();
    facts.setConsent(LEARNER_ID, 'activity_participation', 'MISSING');
    const forgedInput = {
      learner_id: LEARNER_ID,
      period_id: 'term-7',
      intent_id: 'intent-forged-01',
      consent_state: 'GRANTED',
      organization_id: OTHER_LEAF.organizationId,
      tenant_id: OTHER_TENANT.tenantId,
      role: 'admin',
    };
    expect(
      await domainCodeOf(
        services.records.enrolLearner(
          SCOPE,
          ACTOR,
          ACTIVITY_ID,
          forgedInput as never,
        ),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_MISSING);
    facts.setConsent(LEARNER_ID, 'activity_participation', 'GRANTED');
    const row = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      forgedInput as never,
    )) as { organization_id: string; tenant_id: string };
    expect(row).toMatchObject({
      organization_id: SCOPE.organizationId,
      tenant_id: SCOPE.tenantId,
    });
    expect(
      store
        .rows('activity_participation_records')
        .filter(
          (r) =>
            r.organization_id !== SCOPE.organizationId ||
            r.tenant_id !== SCOPE.tenantId,
        ),
    ).toEqual([]);
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED', 'guardians-only');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, ACTOR, {
          media_object_id: MEDIA_OBJECT_ID,
          learner_id: LEARNER_ID,
          audience: 'whole-internet',
          intent_id: MEDIA_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(store.rows('activity_media_publications')).toEqual([]);
  });

  it('INV-SEC-004 INV-SEC-005 FR-010: audit facts and error bodies never carry learner names, images or consent free text', async () => {
    const NAME = 'Zanele Dlamini';
    const NOTE = 'guardian mentioned the family court order';
    const { store, facts, services, result } = await world();
    facts.setCorrector(ACTOR);
    const failures: unknown[] = [];
    const capture = async (promise: Promise<unknown>) => {
      try {
        await promise;
      } catch (error) {
        failures.push(error);
      }
    };

    // A successful enrol (granted consent) with the learner name in period_id.
    const named = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      {
        learner_id: LEARNER_ID,
        period_id: `term ${NAME}`,
        intent_id: 'intent-enrol-named',
      },
    )) as { id: string };
    expect(store.rows('activity_participation_records')).toContainEqual(
      expect.objectContaining({ id: named.id, period_id: `term ${NAME}` }),
    );
    // A successful first result on a fresh participation and event with the
    // name in value and source_ref (not a duplicate-result refusal).
    const fresh = await services.events.scheduleEvent(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      {
        intent_id: 'intent-schedule-named',
        starts_at: '2026-12-05T14:00:00Z',
        ends_at: '2026-12-05T15:00:00Z',
      },
    );
    const recorded = await services.results.recordResult(
      SCOPE,
      ACTOR,
      fresh.event_id,
      {
        participation_id: named.id,
        value: `${NAME} won`,
        source_ref: `sheet ${NAME}`,
        intent_id: 'intent-result-named',
      },
    );
    expect(store.rows('activity_result_versions')).toContainEqual(
      expect.objectContaining({
        result_id: recorded.result_id,
        value: `${NAME} won`,
        source_ref: `sheet ${NAME}`,
      }),
    );
    await services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
      base_version: 1,
      value: `${NAME} corrected`,
      source_ref: `sheet ${NAME}`,
      reason: `${NAME} ${NOTE}`,
      intent_id: CORRECT_INTENT,
    });
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'REVOKED');
    await capture(
      services.recognition.publish(SCOPE, ACTOR, result.result_id, {
        audience: `${NAME} fan club ${NOTE}`,
        intent_id: RECOGNITION_INTENT,
      }),
    );
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');
    const recognition = await services.recognition.publish(
      SCOPE,
      ACTOR,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: 'intent-recognition-02' },
    );
    await services.recognition.withdraw(
      SCOPE,
      ACTOR,
      recognition.recognition_id,
      { reason: `${NAME} ${NOTE}`, intent_id: 'intent-withdraw-rec' },
    );
    facts.setScan(MEDIA_OBJECT_ID, 'INFECTED');
    await capture(
      services.media.publish(SCOPE, ACTOR, {
        media_object_id: MEDIA_OBJECT_ID,
        learner_id: LEARNER_ID,
        audience: `${NAME} ${NOTE}`,
        intent_id: MEDIA_INTENT,
      }),
    );
    facts.setConsent(LEARNER_ID, 'activity_participation', 'MISSING');
    await capture(
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, {
        learner_id: LEARNER_ID,
        period_id: `term ${NAME}`,
        intent_id: 'intent-enrol-refused',
      }),
    );

    expect(failures.length).toBeGreaterThanOrEqual(3);
    expect(
      store
        .rows('audit_logs')
        .filter((a) =>
          [
            'activity.participation.recorded',
            'activity.result.recorded',
          ].includes(a.action as string),
        ).length,
    ).toBeGreaterThanOrEqual(4);
    const audits = JSON.stringify(store.rows('audit_logs'));
    expect(audits.length).toBeGreaterThan(2);
    for (const secret of [NAME, NOTE, 'Zanele', 'court order']) {
      expect(audits).not.toContain(secret);
    }
    const bodies = JSON.stringify(
      failures.map((e) => ({
        message: (e as Error).message,
        response: (e as { getResponse?: () => unknown }).getResponse?.(),
      })),
    );
    for (const secret of [NAME, NOTE, 'Zanele', 'court order']) {
      expect(bodies).not.toContain(secret);
    }
    expect(audits).toContain('activity.participation.refused');
  });

  it('INV-CONC-002 INV-CONC-008 FR-009 NOT_PROVEN (no activity handler declares the catalogue_operation_id contract: the shared IdempotencyInterceptor binds the key to tenant, method+path, actor/scope and the body digest but the catalogue operation id facet is added only by @DurableMutation, which no activity handler uses, and no activity operation is admitted by the release catalogue or profile, so the required catalogue_operation_id binding is a release-catalogue/profile decision): when the transaction fails after the intent marker and effect are written, no marker, effect or audit row remains and the same intent can be retried once', async () => {
    const store = inMemoryActivityStore({
      extra_curricular_activities: [
        {
          id: ACTIVITY_ID,
          tenant_id: SCOPE.tenantId,
          organization_id: SCOPE.organizationId,
        },
      ],
    });
    const failing = { on: true };
    const prisma = new Proxy(store.prisma, {
      get(target, property) {
        if (property !== '$transaction') return target[property as string];
        return (fn: (tx: unknown) => Promise<unknown>) =>
          (target.$transaction as (f: typeof fn) => Promise<unknown>)((tx) =>
            fn(
              new Proxy(tx as Record<string, unknown>, {
                get(inner, name) {
                  if (name === 'audit_logs' && failing.on) {
                    return {
                      create: () => Promise.reject(new Error('audit down')),
                    };
                  }
                  return inner[name as string];
                },
              }),
            ),
          );
      },
    });
    const services = await buildActivityServices(
      { ...store, prisma } as typeof store,
      programmableFacts(),
    );
    const input = {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      intent_id: ENROL_INTENT,
    };

    await expect(
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, input),
    ).rejects.toThrow('audit down');
    // The marker is the intent_id on the effect row; it rolled back with it.
    expect(store.rows('activity_participation_records')).toEqual([]);
    expect(store.rows('audit_logs')).toEqual([]);
    expect(store.writes).toEqual([]);

    failing.on = false;
    const retried = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      input,
    )) as { id: string };
    expect(store.rows('activity_participation_records')).toEqual([
      expect.objectContaining({ id: retried.id, intent_id: ENROL_INTENT }),
    ]);
    expect(store.rows('audit_logs')).toHaveLength(1);
  });

  it('NOT_PROVEN INV-CONC-002 FR-009: catalogue_operation_id binding of the intent key is not implemented because no activity record model has that column', () => {
    const schema = readFileSync(
      join(__dirname, '../../prisma/schema.prisma'),
      'utf8',
    );
    for (const model of RECORD_MODELS) {
      const block = schema.match(new RegExp(`model ${model} \\{[^}]*\\}`))?.[0];
      expect(block).toContain('tenant_id');
      expect(block).not.toContain('catalogue_operation_id');
    }
  });
});
