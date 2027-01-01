import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import { SPORTS_TEAM_MANAGE_CAPABILITY } from './activities-access';
import { ActivitiesController } from './activities.controller';
import { ActivitiesParticipationController } from './activities-participation.controller';
import { ActivitiesSessionsController } from './activities-sessions.controller';
import { ActivitiesSportsController } from './activities-sports.controller';
import { ActivitiesSportsWritesController } from './activities-sports-writes.controller';
import { ActivitiesSessionActionsController } from './activities-session-actions.controller';
import { ErrorCode } from '../common/errors/error-codes';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesResultsController } from './activities-results.controller';
import { ActivitiesRecordsController } from './activities-records.controller';
import { ActivitiesLeafScopeService } from './activities-leaf-scope.service';
import { DenyAllActivityCapabilityGrants } from './activities-capability-grants.port';
import {
  ACTIVITY_OPERATION_KEY,
  type ActivityOperationId,
} from './activities-operations';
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

const rolesFor = (handler: (...args: never[]) => unknown): string[] =>
  Reflect.getMetadata(ROLES_KEY, handler) ?? [];

describe('canonical activities authorization profile', () => {
  const coreHandlers = [
    ActivitiesController.prototype.createActivity,
    ActivitiesController.prototype.findAllActivities,
    ActivitiesController.prototype.updateActivity,
    ActivitiesParticipationController.prototype.enrollStudent,
    ActivitiesParticipationController.prototype.updateParticipation,
    ActivitiesSessionsController.prototype.createSession,
    ActivitiesSessionActionsController.prototype.recordSessionAttendance,
    ActivitiesSportsController.prototype.getSportsStats,
    ActivitiesSportsController.prototype.getSportsTeams,
    // J095: creating a team left the role profile; the stored grant admits.
    ActivitiesSportsController.prototype.getSportsEvents,
    ActivitiesSportsWritesController.prototype.createSportsEvent,
    ActivitiesSportsWritesController.prototype.updateSportsEvent,
  ];

  it.each([UserRole.GAMES_MASTER, UserRole.SENIOR_MASTER, UserRole.PATRON])(
    'grants %s every core handler while preserving the established operators',
    (role) => {
      expect(coreHandlers).not.toHaveLength(0);
      for (const handler of coreHandlers) {
        const roles = rolesFor(handler);
        expect(roles).not.toHaveLength(0);
        expect(roles).toContain(role);
        expect(roles).toContain(UserRole.ADMIN);
        expect(roles).not.toContain(UserRole.COOK);
      }
    },
  );

  it('admits the sports team routes through the stored grant door (J095)', () => {
    for (const handler of [
      ActivitiesSportsWritesController.prototype.createSportsTeam,
      ActivitiesSportsController.prototype.getSportsTeams,
    ]) {
      const capability = Reflect.getMetadata(SCHOOL_GRANT_DOOR_KEY, handler);
      expect(capability).toBe(SPORTS_TEAM_MANAGE_CAPABILITY);
    }
    expect(
      rolesFor(ActivitiesSportsWritesController.prototype.createSportsTeam),
    ).toHaveLength(0);
  });
});

/**
 * BPA-ACTIVITIES D3 anchors (features/feature-03-activities.md, Test Coverage
 * Map). Authorization for the publication family is three independent gates:
 * the operation's own capability (no role label, deny-all until OWNER-GRANT-001),
 * a fresh consent read at commit, and the exact consented audience. Each anchor
 * drives the real FR services over the in-memory store.
 */
describe('BPA-ACTIVITIES D3', () => {
  const PUBLISHER = 'actor-publisher-1';
  const MEDIA_OBJECT_ID = 'media-object-1';
  const PRIVATE_EVIDENCE = [
    'activity_participation_records',
    'activity_events',
    'activity_event_versions',
    'activity_results',
    'activity_result_versions',
  ];

  const operationOf = (handler: (...args: never[]) => unknown) =>
    Reflect.getMetadata(ACTIVITY_OPERATION_KEY, handler) as
      ActivityOperationId | undefined;

  async function expectCapabilityDenied(operation: ActivityOperationId) {
    const scope = new ActivitiesLeafScopeService(
      new DenyAllActivityCapabilityGrants(),
    );
    await expect(
      scope.resolve(SCOPE.tenantId, ACTOR, operation),
    ).rejects.toMatchObject({
      status: 403,
      response: { code: ErrorCode.ACTIVITY_CAPABILITY_NOT_GRANTED },
    });
  }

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
    return { store, facts, services, participation, result };
  }

  const evidence = (store: ActivityStore) =>
    PRIVATE_EVIDENCE.map((model) => store.snapshot(model));

  it('BP-ACTIVITY-MEDIA-PUBLISH-AC-001: Media publication: activity enrollment or a result cannot authorize an image publication', async () => {
    expect(
      operationOf(ActivitiesPublicationsController.prototype.publishMedia),
    ).toBe('ACTIVITY_MEDIA_PUBLISH');
    expect(
      Reflect.getMetadata(ROLES_KEY, ActivitiesPublicationsController),
    ).toBeUndefined();
    await expectCapabilityDenied('ACTIVITY_MEDIA_PUBLISH');

    const { store, facts, services } = await participantWithResult();
    const before = evidence(store);
    const input = {
      media_object_id: MEDIA_OBJECT_ID,
      learner_id: LEARNER_ID,
      audience: GRANTED_AUDIENCE,
      intent_id: MEDIA_INTENT,
    };

    // Enrolment + result exist, media consent does not: refused.
    facts.setConsent(LEARNER_ID, 'activity_media', 'MISSING');
    expect(
      await domainCodeOf(services.media.publish(SCOPE, PUBLISHER, input)),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    facts.setConsent(LEARNER_ID, 'activity_media', 'REVOKED');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          ...input,
          intent_id: 'intent-media-revoked',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    facts.setConsent(LEARNER_ID, 'activity_media', 'GRANTED');
    facts.setScan(MEDIA_OBJECT_ID, 'INFECTED');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          ...input,
          intent_id: 'intent-media-infected',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_SCAN_UNUSABLE);
    facts.setScan(MEDIA_OBJECT_ID, 'USABLE');
    expect(
      await domainCodeOf(
        services.media.publish(SCOPE, PUBLISHER, {
          ...input,
          audience: 'public-website',
          intent_id: 'intent-media-wide',
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_AUDIENCE_WIDENED);
    expect(store.rows('activity_media_publications')).toEqual([]);
    expect(evidence(store)).toEqual(before);
    expect(
      store
        .rows('audit_logs')
        .filter((a) => a.action === 'activity.media.publish_denied'),
    ).toHaveLength(4);

    // Each attempt re-read consent and scan (nothing was cached).
    const mediaConsentReads = facts.port.readConsent.mock.calls.filter(
      (call) => call[2] === 'activity_media',
    );
    expect(mediaConsentReads).toHaveLength(4);

    const published = await services.media.publish(SCOPE, PUBLISHER, {
      ...input,
      intent_id: 'intent-media-ok',
    });
    expect(published).toMatchObject({ state: 'PUBLISHED' });
    expect(store.rows('activity_media_publications')).toEqual([
      expect.objectContaining({
        media_object_id: MEDIA_OBJECT_ID,
        audience: GRANTED_AUDIENCE,
        scan_state_at_publish: 'USABLE',
        consent_ref: expect.stringContaining('activity_media'),
        published_by: PUBLISHER,
      }),
    ]);
    expect(evidence(store)).toEqual(before);
    for (const model of FOREIGN_AUTHORITY_MODELS) {
      expect(store.accessed.has(model)).toBe(false);
    }
  });

  it('BP-ACTIVITY-PARTICIPATION-AC-001: Separation control: record an authorized participation/result without publishing name/photo', async () => {
    // Each step is its own operation with its own capability; none implies another.
    const operations = [
      operationOf(ActivitiesRecordsController.prototype.enrol),
      operationOf(ActivitiesResultsController.prototype.recordResult),
      operationOf(
        ActivitiesPublicationsController.prototype.publishRecognition,
      ),
      operationOf(ActivitiesPublicationsController.prototype.publishMedia),
    ];
    expect(operations).toEqual([
      'ACTIVITY_PARTICIPATION_RECORD',
      'ACTIVITY_RESULT_RECORD',
      'ACTIVITY_RECOGNITION_PUBLISH',
      'ACTIVITY_MEDIA_PUBLISH',
    ]);
    for (const operation of operations) {
      await expectCapabilityDenied(operation as ActivityOperationId);
    }

    const { store, result } = await participantWithResult();

    expect(result.recognition).toBe('WITHHELD');
    expect(store.rows('activity_recognitions')).toEqual([]);
    expect(store.rows('activity_media_publications')).toEqual([]);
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
    for (const model of PRIVATE_EVIDENCE) {
      for (const row of store.rows(model)) {
        expect(Object.keys(row).filter((k) => JUDGMENT_KEY.test(k))).toEqual(
          [],
        );
      }
    }
    // Audit facts carry no learner identity (FR-010 redaction).
    for (const audit of store.rows('audit_logs')) {
      expect(JSON.stringify(audit.changes ?? {})).not.toContain(LEARNER_ID);
    }
  });

  it('BP-ACTIVITY-RECOGNITION-PUBLISH-AC-001: Recognition publication: a result can remain private while recognition is withheld', async () => {
    expect(
      operationOf(
        ActivitiesPublicationsController.prototype.publishRecognition,
      ),
    ).toBe('ACTIVITY_RECOGNITION_PUBLISH');
    expect(
      operationOf(
        ActivitiesPublicationsController.prototype.withdrawRecognition,
      ),
    ).toBe('ACTIVITY_RECOGNITION_WITHDRAW');
    await expectCapabilityDenied('ACTIVITY_RECOGNITION_PUBLISH');
    await expectCapabilityDenied('ACTIVITY_RECOGNITION_WITHDRAW');

    const { store, facts, services, result } = await participantWithResult();
    const resultBefore = [
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ];

    facts.setConsent(LEARNER_ID, 'activity_recognition', 'MISSING');
    expect(
      await domainCodeOf(
        services.recognition.publish(SCOPE, PUBLISHER, result.result_id, {
          audience: GRANTED_AUDIENCE,
          intent_id: RECOGNITION_INTENT,
        }),
      ),
    ).toBe(ErrorCode.ACTIVITY_CONSENT_REVOKED);
    expect(store.rows('activity_recognitions')).toEqual([]);

    facts.setConsent(LEARNER_ID, 'activity_recognition', 'GRANTED');
    const published = await services.recognition.publish(
      SCOPE,
      PUBLISHER,
      result.result_id,
      { audience: GRANTED_AUDIENCE, intent_id: 'intent-recognition-02' },
    );
    expect(published).toEqual({
      recognition_id: expect.any(String),
      state: 'PUBLISHED',
      minimization: 'label_only',
    });
    const [row] = store.rows('activity_recognitions');
    expect(Object.keys(row).filter((k) => IDENTITY_KEY.test(k))).toEqual([]);
    expect(row).toMatchObject({
      published_by: PUBLISHER,
      consent_ref: expect.stringContaining('activity_recognition'),
    });

    const withdrawn = await services.recognition.withdraw(
      SCOPE,
      PUBLISHER,
      published.recognition_id,
      { reason: 'Guardian request', intent_id: 'intent-recognition-withdraw' },
    );
    expect(withdrawn).toEqual({
      recognition_id: published.recognition_id,
      state: 'WITHDRAWN',
    });
    expect(store.rows('activity_recognitions')[0]).toMatchObject({
      state: 'WITHDRAWN',
      withdrawn_by: PUBLISHER,
      withdraw_reason: 'Guardian request',
    });
    expect([
      store.snapshot('activity_results'),
      store.snapshot('activity_result_versions'),
    ]).toEqual(resultBefore);
  });
});
