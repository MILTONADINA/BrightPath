import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from './errors/error-codes';
import type { LeafScope } from '../activities/activities-facts.port';
import {
  ACTIVITY_ID,
  ACTOR,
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
} from '../activities/testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS,
  IDENTITY_KEY,
  JUDGMENT_KEY,
  buildActivityServices,
  domainCodeOf,
  inMemoryActivityStore,
  programmableFacts,
  type ActivityStore,
} from '../activities/testing/activities-us-acceptance.fixtures';

/**
 * BPA-ACTIVITIES D5 acceptance anchors (features/feature-03-activities.md,
 * Test Coverage Map, SC-002 / SC-004 / SC-006). Each anchor runs a whole
 * journey through every real FR service over one in-memory store and then
 * inspects every row that exists. The store holds two tenants and two sibling
 * school leaves of the first tenant, each with its own activity.
 *
 * Gaps recorded, not fixed (implementation is outside this task's scope):
 * - No FR service exposes a read of participation/result/recognition rows, so
 *   SC-006 "cannot read" is proved through the scoped lookups every write path
 *   performs (a foreign scope answers 404, identical to an unknown id).
 * - ActivitiesMediaService.withdraw has no withdraw_intent_id replay: a second
 *   withdraw with the same intent answers 409, unlike recognition withdrawal.
 */

const PUBLISHER = 'actor-publisher-1';
const MEDIA_OBJECT_ID = 'media-object-1';
const SIBLING_ACTIVITY_ID = 'activity-chess-sibling';
const OTHER_TENANT_ACTIVITY_ID = 'activity-chess-tenant-b';

const PUBLIC_PROJECTIONS = [
  'activity_recognitions',
  'activity_media_publications',
] as const;

const ACTIVITY_MODELS = [
  'activity_events',
  'activity_event_versions',
  'activity_participation_records',
  'activity_results',
  'activity_result_versions',
  'activity_recognitions',
  'activity_media_publications',
  'audit_logs',
] as const;

/** Two tenants; the first tenant has two sibling school leaves. */
function twoTenantStore() {
  return inMemoryActivityStore({
    extra_curricular_activities: [
      {
        id: ACTIVITY_ID,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      },
      {
        id: SIBLING_ACTIVITY_ID,
        tenant_id: OTHER_LEAF.tenantId,
        organization_id: OTHER_LEAF.organizationId,
      },
      {
        id: OTHER_TENANT_ACTIVITY_ID,
        tenant_id: OTHER_TENANT.tenantId,
        organization_id: OTHER_TENANT.organizationId,
      },
    ],
  });
}

async function journey() {
  const store = twoTenantStore();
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
      value: 'First place, under-13 chess',
      source_ref: 'coach-sheet-7',
      intent_id: RESULT_INTENT,
    },
  );
  return { store, facts, services, participation, event, result };
}

type Journey = Awaited<ReturnType<typeof journey>>;

function snapshotAll(store: ActivityStore) {
  return ACTIVITY_MODELS.map((model) => store.snapshot(model));
}

function expectNoPublicProjection(store: ActivityStore) {
  for (const model of PUBLIC_PROJECTIONS) expect(store.rows(model)).toEqual([]);
}

function expectNoJudgment(store: ActivityStore) {
  for (const model of [
    'activity_participation_records',
    'activity_results',
    'activity_result_versions',
    'activity_events',
    'activity_event_versions',
  ]) {
    for (const row of store.rows(model)) {
      expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual([]);
    }
  }
}

function expectForeignAuthorityUntouched(store: ActivityStore) {
  for (const model of FOREIGN_AUTHORITY_MODELS) {
    expect(store.accessed.has(model)).toBe(false);
  }
}

/**
 * SC-006: a second tenant and a sibling leaf can schedule, change, enrol,
 * withdraw, record, correct, publish and withdraw nothing of the first leaf.
 * Every attempt answers 404 and no row of any activity model changes.
 */
async function expectIsolated(
  j: Journey,
  ids: { recognitionId?: string; mediaPublicationId?: string } = {},
) {
  const { store, services, participation, event, result } = j;
  const before = snapshotAll(store);
  const consentReads = j.facts.port.readConsent.mock.calls.length;
  const attempts = (scope: LeafScope): Array<Promise<unknown>> => [
    services.events.scheduleEvent(scope, ACTOR, ACTIVITY_ID, {
      intent_id: `iso-schedule-${scope.organizationId}`,
      starts_at: '2026-11-21T14:00:00Z',
      ends_at: '2026-11-21T15:00:00Z',
    }),
    services.events.changeEvent(scope, ACTOR, event.event_id, {
      intent_id: `iso-change-${scope.organizationId}`,
      starts_at: '2026-11-21T14:00:00Z',
      ends_at: '2026-11-21T15:00:00Z',
      base_version: 1,
    }),
    services.records.enrolLearner(scope, ACTOR, ACTIVITY_ID, {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      // The first leaf's intent: a foreign scope must not replay it.
      intent_id: ENROL_INTENT,
    }),
    services.records.withdrawParticipation(
      scope,
      ACTOR,
      participation.id,
      `iso-withdraw-${scope.organizationId}`,
    ),
    services.results.recordResult(scope, ACTOR, event.event_id, {
      participation_id: participation.id,
      value: 'Injected',
      source_ref: 'foreign',
      intent_id: `iso-result-${scope.organizationId}`,
    }),
    services.corrections.correctResult(scope, ACTOR, result.result_id, {
      base_version: 1,
      value: 'Injected',
      source_ref: 'foreign',
      reason: 'Foreign correction',
      intent_id: `iso-correct-${scope.organizationId}`,
    }),
    services.recognition.publish(scope, PUBLISHER, result.result_id, {
      audience: GRANTED_AUDIENCE,
      intent_id: `iso-recognition-${scope.organizationId}`,
    }),
    services.media.publish(scope, PUBLISHER, {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: `iso-media-${scope.organizationId}`,
    }),
    ...(ids.recognitionId
      ? [
          services.recognition.withdraw(scope, PUBLISHER, ids.recognitionId, {
            reason: 'Foreign withdrawal',
            intent_id: `iso-recognition-withdraw-${scope.organizationId}`,
          }),
        ]
      : []),
    ...(ids.mediaPublicationId
      ? [
          services.media.withdraw(
            scope,
            PUBLISHER,
            ids.mediaPublicationId,
            'Foreign withdrawal',
            `iso-media-withdraw-${scope.organizationId}`,
          ),
        ]
      : []),
  ];

  for (const scope of [OTHER_TENANT, OTHER_LEAF]) {
    const outcomes = await Promise.allSettled(attempts(scope));
    for (const outcome of outcomes) {
      expect(outcome.status).toBe('rejected');
      expect((outcome as PromiseRejectedResult).reason).toBeInstanceOf(
        NotFoundException,
      );
    }
  }
  expect(snapshotAll(store)).toEqual(before);
  // No foreign attempt reached a consent read for the first leaf's learner.
  expect(j.facts.port.readConsent.mock.calls.length).toBe(consentReads);
}

describe('BPA-ACTIVITIES D5', () => {
  it('BP-ACTIVITY-ACHIEVEMENT-RECORD-AC-001: Achievement record: a recorded result creates no public recognition or inferred merit/conduct label', async () => {
    const j = await journey();
    const { store, facts, services, result } = j;

    expect(result).toEqual({
      result_id: expect.any(String),
      version: 1,
      recognition: 'WITHHELD',
    });
    expect(store.rows('activity_result_versions')).toEqual([
      expect.objectContaining({
        result_id: result.result_id,
        version: 1,
        recorded_by: ACTOR,
        source_ref: 'coach-sheet-7',
      }),
    ]);

    // Correction: refused without the configured corrector, then appended.
    expect(
      await domainCodeOf(
        services.corrections.correctResult(SCOPE, ACTOR, result.result_id, {
          base_version: 1,
          value: 'Second place, under-13 chess',
          source_ref: 'coach-sheet-8',
          reason: 'Tie-break recount',
          intent_id: 'intent-correct-unset',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CORRECTOR_REQUIRED);
    facts.setCorrector(ACTOR);
    const v1 = store.snapshot('activity_result_versions')[0];
    const corrected = await services.corrections.correctResult(
      SCOPE,
      ACTOR,
      result.result_id,
      {
        base_version: 1,
        value: 'Second place, under-13 chess',
        source_ref: 'coach-sheet-8',
        reason: 'Tie-break recount',
        intent_id: CORRECT_INTENT,
      },
    );
    expect(corrected).toEqual({
      result_id: result.result_id,
      version: 2,
      corrects_version: 1,
    });
    expect(store.snapshot('activity_result_versions')[0]).toEqual(v1);

    expectNoPublicProjection(store);
    expectNoJudgment(store);
    expectForeignAuthorityUntouched(store);
    expect(store.writtenModels()).toEqual([
      'activity_event_versions',
      'activity_events',
      'activity_participation_records',
      'activity_result_versions',
      'activity_results',
      'audit_logs',
    ]);
    await expectIsolated(j);
  });

  it('BP-ACTIVITY-EVENT-SCHEDULE-AC-001: Event schedule: scheduling an event does not enroll learners, authorize transport, collect media consent or publish', async () => {
    const store = twoTenantStore();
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
    const changed = await services.events.changeEvent(
      SCOPE,
      ACTOR,
      created.event_id,
      { ...window, intent_id: 'intent-change-01', base_version: 1 },
    );
    // The sibling leaf schedules its own activity; it never sees the first.
    const sibling = await services.events.scheduleEvent(
      OTHER_LEAF,
      ACTOR,
      SIBLING_ACTIVITY_ID,
      { ...window, intent_id: 'intent-schedule-sibling' },
    );
    await expect(
      services.events.changeEvent(OTHER_LEAF, ACTOR, created.event_id, {
        ...window,
        intent_id: 'intent-change-sibling',
        base_version: 2,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      services.events.scheduleEvent(OTHER_TENANT, ACTOR, ACTIVITY_ID, {
        ...window,
        intent_id: 'intent-schedule-tenant-b',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(changed).toMatchObject({ event_id: created.event_id, version: 2 });
    expect(sibling.event_id).not.toBe(created.event_id);
    expect(
      store
        .rows('activity_events')
        .map((e) => [e.organization_id, e.current_version]),
    ).toEqual([
      [SCOPE.organizationId, 2],
      [OTHER_LEAF.organizationId, 1],
    ]);
    expect(store.writtenModels()).toEqual([
      'activity_event_versions',
      'activity_events',
      'audit_logs',
    ]);
    for (const model of [
      'activity_participation_records',
      'activity_results',
      'activity_result_versions',
      ...PUBLIC_PROJECTIONS,
      ...FOREIGN_AUTHORITY_MODELS,
    ]) {
      expect(store.rows(model)).toEqual([]);
    }
    expectForeignAuthorityUntouched(store);
    // No enrolment, consent, custody, eligibility or scan fact was read.
    for (const read of Object.values(facts.port)) {
      expect(read).not.toHaveBeenCalled();
    }
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication', async () => {
    const j = await journey();
    const { store, facts, services } = j;
    const privateBefore = [
      'activity_participation_records',
      'activity_results',
      'activity_result_versions',
    ].map((m) => store.snapshot(m));
    const input = {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: MEDIA_INTENT,
    };

    // Enrolled with a recorded result, no media consent: refused.
    facts.setConsent(LEARNER_ID, 'activity_media', 'MISSING');
    expect(
      await domainCodeOf(services.media.publish(SCOPE, PUBLISHER, input)),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED');
    facts.setScan(MEDIA_OBJECT_ID, 'PENDING');
    expect(
      await domainCodeOf(services.media.publish(SCOPE, PUBLISHER, input)),
    ).toBe(ErrorCode.ACTIVITY_SCAN_UNUSABLE);
    facts.setScan(MEDIA_OBJECT_ID, 'USABLE');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          ...input,
          audience: 'public-website',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expectNoPublicProjection(store);

    const published = await services.media.publish(SCOPE, PUBLISHER, input);
    expect(published).toMatchObject({ state: 'PUBLISHED' });
    const publicationId = (published as { media_publication_id: string })
      .media_publication_id;

    // Consent revoked afterwards: the next image is refused at commit.
    facts.setConsent(LEARNER_ID, 'activity_media', 'REVOKED');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          ...input,
          media_object_id: 'media-object-2',
          intent_id: 'intent-media-02',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(store.rows('activity_media_publications')).toEqual([
      expect.objectContaining({
        id: publicationId,
        media_object_id: MEDIA_OBJECT_ID,
        audience: GRANTED_AUDIENCE,
        scan_state_at_publish: 'USABLE',
        state: 'PUBLISHED',
      }),
    ]);

    await expectIsolated(j, { mediaPublicationId: publicationId });

    const withdrawn = await services.media.withdraw(
      SCOPE,
      PUBLISHER,
      publicationId,
      'Guardian request',
      'intent-media-withdraw',
    );
    expect(withdrawn).toEqual({
      media_publication_id: publicationId,
      state: 'WITHDRAWN',
    });
    // Private evidence is retained through every denial and the withdrawal.
    expect(
      [
        'activity_participation_records',
        'activity_results',
        'activity_result_versions',
      ].map((m) => store.snapshot(m)),
    ).toEqual(privateBefore);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => String(a.action).startsWith('activity.media'))
        .map((a) => [a.action, a.status]),
    ).toEqual([
      ['activity.media.publish_denied', 'refused'],
      ['activity.media.publish_denied', 'refused'],
      ['activity.media.publish_denied', 'refused'],
      ['activity.media.published', 'success'],
      ['activity.media.publish_denied', 'refused'],
      ['activity.media.withdrawn', 'success'],
    ]);
    expectForeignAuthorityUntouched(store);
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo', async () => {
    const j = await journey();
    const { store, facts, services, result } = j;

    // Recording publishes nothing and labels nothing.
    expectNoPublicProjection(store);
    expectNoJudgment(store);
    for (const audit of store.rows('audit_logs')) {
      expect(JSON.stringify(audit.changes ?? {})).not.toContain(LEARNER_ID);
    }

    // SC-002: consent reviewed as GRANTED, then revoked before publication.
    const reviewed = await facts.port.readConsent(
      SCOPE,
      LEARNER_ID,
      'activity_recognition',
    );
    expect(reviewed.state).toBe('GRANTED');
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'REVOKED');
    facts.setConsent(LEARNER_ID, 'activity_media', 'REVOKED');
    const readsBefore = facts.port.readConsent.mock.calls.length;

    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          media_object_id: MEDIA_OBJECT_ID,
          learner_id: LEARNER_ID,
          audience: GRANTED_AUDIENCE,
          intent_id: MEDIA_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    // Both publications read consent at commit, after the review.
    expect(
      facts.port.readConsent.mock.calls
        .slice(readsBefore)
        .map((call) => call[2]),
    ).toEqual(['activity_recognition', 'activity_media']);
    expectNoPublicProjection(store);

    // Re-granted: only a separate publication creates a minimized projection.
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');
    const projection = await services.recognition.publish(
      SCOPE,
      PUBLISHER,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: 'intent-recognition-02' },
    );
    expect(projection).toEqual({
      recognition_id: expect.any(String),
      state: 'PUBLISHED',
      minimization: 'label_only',
    });
    const [row] = store.rows('activity_recognitions');
    expect(Object.keys(row).filter((k) => IDENTITY_KEY.test(k))).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
    expectForeignAuthorityUntouched(store);
  });

  it('BP-ACTIVITY-PARTICIPATION-RECORD-AC-001: Participation record: missing consent/custody/eligibility refuses participation', async () => {
    const store = twoTenantStore();
    const facts = programmableFacts();
    const services = await buildActivityServices(store, facts);
    const enrol = {
      learner_id: LEARNER_ID,
      period_id: PERIOD_ID,
      intent_id: ENROL_INTENT,
    };

    const refusals: Array<[() => void, ErrorCode]> = [
      [
        () => facts.setConsent(LEARNER_ID, 'activity_participation', 'MISSING'),
        ErrorCode.ACTIVITY_CONSENT_MISSING,
      ],
      [
        () => {
          facts.setConsent(LEARNER_ID, 'activity_participation', 'GRANTED');
          facts.setCustody(LEARNER_ID, 'UNRESOLVED');
        },
        ErrorCode.ACTIVITY_CUSTODY_UNRESOLVED,
      ],
      [
        () => {
          facts.setCustody(LEARNER_ID, 'RESOLVED');
          facts.setEligible(LEARNER_ID, false);
        },
        ErrorCode.ACTIVITY_NOT_ELIGIBLE,
      ],
    ];
    for (const [arrange, code] of refusals) {
      arrange();
      expect(
        await domainCodeOf(
          services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
        ),
      ).toBe(code);
      expect(store.rows('activity_participation_records')).toEqual([]);
    }
    expect(
      store.rows('audit_logs').map((a) => [a.action, a.status]),
    ).toEqual([
      ['activity.participation.refused', 'refused'],
      ['activity.participation.refused', 'refused'],
      ['activity.participation.refused', 'refused'],
    ]);

    // SC-004: facts now hold; the intent is replayed sequentially and
    // concurrently. Exactly one participation row and one audit fact result.
    facts.setEligible(LEARNER_ID, true);
    const first = (await services.records.enrolLearner(
      SCOPE,
      ACTOR,
      ACTIVITY_ID,
      enrol,
    )) as { id: string };
    const replays = (await Promise.all([
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
      services.records.enrolLearner(SCOPE, ACTOR, ACTIVITY_ID, enrol),
    ])) as Array<{ id: string }>;

    expect(replays.map((r) => r.id)).toEqual([first.id, first.id]);
    expect(store.rows('activity_participation_records')).toEqual([
      expect.objectContaining({
        id: first.id,
        status: 'enrolled',
        intent_id: ENROL_INTENT,
        tenant_id: SCOPE.tenantId,
        organization_id: SCOPE.organizationId,
      }),
    ]);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.action === 'activity.participation.recorded'),
    ).toEqual([
      expect.objectContaining({
        resource_id: first.id,
        status: 'success',
        tenant_id: SCOPE.tenantId,
        school_id: SCOPE.organizationId,
      }),
    ]);

    // Withdrawal ends the participation; its replay adds nothing.
    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      first.id,
      WITHDRAW_INTENT,
    );
    await services.records.withdrawParticipation(
      SCOPE,
      ACTOR,
      first.id,
      WITHDRAW_INTENT,
    );
    expect(store.rows('activity_participation_records')).toEqual([
      expect.objectContaining({ id: first.id, status: 'withdrawn' }),
    ]);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.action === 'activity.participation.withdrawn'),
    ).toHaveLength(1);
    expectNoJudgment(store);
    expectNoPublicProjection(store);
    expectForeignAuthorityUntouched(store);
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld', async () => {
    const j = await journey();
    const { store, facts, services, result } = j;
    const resultEvidence = () => [
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ];
    const before = resultEvidence();

    // Withheld: no consent, or a widened audience, keeps the result private.
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'MISSING');
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: 'public-website',
          intent_id: 'intent-recognition-wide',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(resultEvidence()).toEqual(before);

    const published = await services.recognition.publish(
      SCOPE,
      PUBLISHER,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: 'intent-recognition-02' },
    );
    expect(JSON.stringify(published)).not.toMatch(IDENTITY_KEY);
    const [row] = store.rows('activity_recognitions');
    expect(row).toMatchObject({
      result_id: result.result_id,
      state: 'PUBLISHED',
      audience: GRANTED_AUDIENCE,
      minimization: 'label_only',
      published_by: PUBLISHER,
    });
    expect(Object.keys(row).filter((k) => IDENTITY_KEY.test(k))).toEqual([]);

    // SC-006 over the published state: no foreign scope can touch it.
    await expectIsolated(j, { recognitionId: published.recognition_id });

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
      }),
    ]);
    expect(store.rows('audit_logs').at(-1)).toMatchObject({
      action: 'activity.recognition.withdrawn',
      user_id: PUBLISHER,
      status: 'success',
    });
    // Withdrawal never rewrites the result.
    expect(resultEvidence()).toEqual(before);
  });
});
