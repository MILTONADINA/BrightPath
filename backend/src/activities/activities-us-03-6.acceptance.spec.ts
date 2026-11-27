import { ErrorCode } from '../common/errors/error-codes';
import type { ScanState } from './graph-activities-policy-helper';
import {
  ACTIVITY_ID,
  ACTOR,
  ENROL_INTENT,
  GRANTED_AUDIENCE,
  LEARNER_ID,
  MEDIA_INTENT,
  PERIOD_ID,
  RESULT_INTENT,
  SCHEDULE_INTENT,
  SCOPE,
} from './testing/activities-behaviour.fixtures';
import {
  FOREIGN_AUTHORITY_MODELS,
  buildActivityServices,
  domainCodeOf,
  programmableFacts,
  seededStore,
  type ActivityStore,
} from './testing/activities-us-acceptance.fixtures';

/**
 * US-03.6 acceptance (BP-ACTIVITY-MEDIA-PUBLISH-AC-001,
 * BP-ACTIVITY-MEDIA-PUBLISH-001). Exercises FR-006 through ActivitiesMediaService:
 * only current learner-purpose media consent, a USABLE scan read at commit and the
 * exact consented audience authorize one specific image. Every denial keeps the
 * private evidence (participation, result, media object custody) unchanged.
 * The media operation itself stays disabled in the V1 profile (OWNER-FILE-001).
 */

const MEDIA_OBJECT_ID = 'media-object-1';
const PUBLISHER = 'actor-publisher-1';

const mediaInput = {
  media_object_id: MEDIA_OBJECT_ID,
  learner_id: LEARNER_ID,
  audience: GRANTED_AUDIENCE,
  intent_id: MEDIA_INTENT,
};

async function participantWithResult() {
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
  await services.results.recordResult(SCOPE, ACTOR, event.event_id, {
    participation_id: participation.id,
    value: 'Completed round 3',
    source_ref: 'coach-sheet-7',
    intent_id: RESULT_INTENT,
  });
  return { store, facts, services };
}

const PRIVATE_EVIDENCE = [
  'activity_participation_records',
  'activity_events',
  'activity_event_versions',
  'activity_results',
  'activity_result_versions',
] as const;

function evidence(store: ActivityStore) {
  return PRIVATE_EVIDENCE.map((model) => store.snapshot(model));
}

async function expectDenied(
  store: ActivityStore,
  attempt: Promise<unknown>,
  code: ErrorCode,
) {
  const before = evidence(store);
  const writesBefore = store.writes.length;

  expect(await domainCodeOf(attempt)).toBe(code);

  expect(store.rows('activity_media_publications')).toEqual([]);
  expect(evidence(store)).toEqual(before);
  expect(store.writes.slice(writesBefore)).toEqual([
    { model: 'audit_logs', op: 'create' },
  ]);
  expect(store.rows('audit_logs').at(-1)).toMatchObject({
    action: 'activity.media.publish_denied',
    status: 'refused',
  });
  for (const model of FOREIGN_AUTHORITY_MODELS) {
    expect(store.accessed.has(model)).toBe(false);
  }
}

describe('US-03.6 Publish one specific media object under current consent (BP-ACTIVITY-MEDIA-PUBLISH-AC-001)', () => {
  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: enrolment and a result alone cannot authorize an image publication', async () => {
    const { store, facts, services } = await participantWithResult();
    facts.setConsent(LEARNER_ID, 'activity_media', 'MISSING');

    await expectDenied(
      store,
      services.media.publish(SCOPE, PUBLISHER, mediaInput),
      ErrorCode.ACTIVITY_CONSENT_REVOKED,
    );
    expect(facts.port.readConsent).toHaveBeenLastCalledWith(
      SCOPE,
      LEARNER_ID,
      'activity_media',
    );
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: revoked media consent denies publication', async () => {
    const { store, facts, services } = await participantWithResult();
    facts.setConsent(LEARNER_ID, 'activity_media', 'REVOKED');

    await expectDenied(
      store,
      services.media.publish(SCOPE, PUBLISHER, mediaInput),
      ErrorCode.ACTIVITY_CONSENT_REVOKED,
    );
  });

  it.each<ScanState>(['PENDING', 'INFECTED', 'UNKNOWN'])(
    'BP-ACTIVITY-MEDIA-PUBLISH-AC-001: scan state %s is unusable and denies publication',
    async (scan) => {
      const { store, facts, services } = await participantWithResult();
      facts.setScan(MEDIA_OBJECT_ID, scan);

      await expectDenied(
        store,
        services.media.publish(SCOPE, PUBLISHER, mediaInput),
        ErrorCode.ACTIVITY_SCAN_UNUSABLE,
      );
      expect(facts.port.readMediaScan).toHaveBeenCalledWith(
        SCOPE,
        MEDIA_OBJECT_ID,
      );
    },
  );

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: an audience wider than the consented one denies publication', async () => {
    const { store, services } = await participantWithResult();

    await expectDenied(
      store,
      services.media.publish(SCOPE, PUBLISHER, {
        ...mediaInput,
        audience: 'public-website',
      }),
      ErrorCode.ACTIVITY_AUDIENCE_WIDENED,
    );
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: consent with no recorded audience fails closed', async () => {
    const { store, facts, services } = await participantWithResult();
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED', null);

    await expectDenied(
      store,
      services.media.publish(SCOPE, PUBLISHER, mediaInput),
      ErrorCode.ACTIVITY_AUDIENCE_WIDENED,
    );
  });

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: a denial re-reads facts at the next attempt; only current consent, a usable scan and the exact audience publish', async () => {
    const { store, facts, services } = await participantWithResult();
    facts.setScan(MEDIA_OBJECT_ID, 'PENDING');
    await expectDenied(
      store,
      services.media.publish(SCOPE, PUBLISHER, mediaInput),
      ErrorCode.ACTIVITY_SCAN_UNUSABLE,
    );

    facts.setScan(MEDIA_OBJECT_ID, 'USABLE');
    const before = evidence(store);
    const published = await services.media.publish(SCOPE, PUBLISHER, {
      ...mediaInput,
      intent_id: 'intent-media-02',
    });

    expect(published).toMatchObject({ state: 'PUBLISHED' });
    expect(store.rows('activity_media_publications')).toEqual([
      expect.objectContaining({
        media_object_id: MEDIA_OBJECT_ID,
        learner_id: LEARNER_ID,
        audience: GRANTED_AUDIENCE,
        scan_state_at_publish: 'USABLE',
        consent_ref: expect.stringContaining('activity_media'),
        published_by: PUBLISHER,
      }),
    ]);
    expect(evidence(store)).toEqual(before);
  });
});
