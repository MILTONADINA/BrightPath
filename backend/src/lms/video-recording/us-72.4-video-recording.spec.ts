import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { VideoProviderProfileFacts } from '../../common/graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { VideoRecordingAuthority } from './video-recording-authority.helper';
import { RECORDING_CAPABILITY } from './video-recording.capability-refs';
import { VideoRecordingConsentService } from './video-recording-consent.service';
import {
  quarantineAcceptedBytes,
  quarantinedRecordingReleasable,
  recordingAccessForAbsentLearner,
} from './video-recording-quarantine.helper';
import { VideoRecordingService } from './video-recording.service';

const TENANT = 'aaaaaaaa-1111-4111-8111-111111111111';
const SCHOOL = 'aaaaaaaa-2222-4222-8222-222222222222';
const LESSON = 'aaaaaaaa-3333-4333-8333-333333333333';
const HOST = 'aaaaaaaa-4444-4444-8444-444444444444';
const REC = 'aaaaaaaa-5555-4555-8555-555555555555';
const intent = (n: number) => `aaaaaaaa-6666-4666-8666-00000000000${n}`;

const ENABLED: VideoProviderProfileFacts = {
  operation: 'record',
  release_profile_lists_operation: true,
  provider_ref: 'p-ref-0001',
  account_ref: 'a-ref-0001',
  country_code: 'GH',
  age_policy_ref: 'age-0001',
  privacy_evidence_ref: 'priv-0001',
  accessibility_evidence_ref: 'a11y-0001',
  custody_ref: 'cust-0001',
  webhook_reconciliation_ref: 'hook-0001',
  outage_ref: 'outage-0001',
  residency_retention_ref: 'resid-0001',
  cost_owner_ref: 'cost-0001',
  kill_switch_ref: 'kill-0001',
};

const GRANT = {
  id: 'aaaaaaaa-7777-4777-8777-777777777777',
  lawful_basis_ref: 'basis-0001',
  notice_ref: 'notice-0001',
  minor_protection_ref: 'minor-0001',
  retention_ref: 'retain-0001',
  caption_ref: 'caption-0001',
  provider_controls_ref: 'controls-0001',
  emergency_stop_ref: 'estop-0001',
  granted_at: new Date('2026-11-02T07:00:00Z'),
  withdrawn_at: null as Date | null,
};

/** An in-memory lesson partition: one grant row and one recording row. */
function world(grant: typeof GRANT | null) {
  const state: {
    grant: typeof GRANT | null;
    recording: {
      id: string;
      state: string;
      storage_object_ref: string | null;
    } | null;
  } = {
    grant,
    recording: null,
  };
  const audits: string[] = [];
  const prisma: any = {
    lms_lessons: {
      findFirst: jest
        .fn()
        .mockResolvedValue({
          id: LESSON,
          organization_id: SCHOOL,
          scheduling_teacher_id: HOST,
        }),
    },
    lms_recording_authorizations: {
      findFirst: jest.fn(() => Promise.resolve(state.grant)),
      updateMany: jest.fn(({ where, data }: any) => {
        if (!state.grant || state.grant.withdrawn_at)
          return Promise.resolve({ count: 0 });
        if (where.id && where.id !== state.grant.id)
          return Promise.resolve({ count: 0 });
        if (data.withdrawn_at)
          state.grant = { ...state.grant, withdrawn_at: data.withdrawn_at };
        return Promise.resolve({ count: 1 });
      }),
    },
    lms_recordings: {
      findFirst: jest.fn(({ where }: any) => {
        const row = state.recording;
        if (!row) return Promise.resolve(null);
        if (where.state && where.state !== row.state)
          return Promise.resolve(null);
        if (where.start_intent_id) return Promise.resolve(null);
        return Promise.resolve(row);
      }),
      create: jest.fn(({ data }: any) => {
        state.recording = {
          id: REC,
          state: data.state,
          storage_object_ref: null,
        };
        return Promise.resolve(state.recording);
      }),
      updateMany: jest.fn(({ where, data }: any) => {
        if (!state.recording || state.recording.state !== where.state)
          return Promise.resolve({ count: 0 });
        state.recording = { ...state.recording, ...data };
        return Promise.resolve({ count: 1 });
      }),
    },
    audit_logs: {
      create: jest.fn(({ data }: any) => {
        audits.push(data.action);
        return Promise.resolve({});
      }),
    },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return { prisma, state, audits };
}

const school: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL],
};
const authority = (record: VideoProviderProfileFacts | null) =>
  new VideoRecordingAuthority(
    {
      grantedScope: (_t, _a, cap) =>
        Promise.resolve(
          cap === RECORDING_CAPABILITY.host ||
            cap === RECORDING_CAPABILITY.withdraw
            ? school
            : null,
        ),
    },
    { recordOperationFacts: () => Promise.resolve(record) },
  );
const hostId = { tenantId: TENANT, actorId: HOST };

async function refusal(promise: Promise<unknown>): Promise<DomainException> {
  return promise.then(
    () => {
      throw new Error('expected a refusal');
    },
    (e: DomainException) => e,
  );
}

describe('US-72.4 Keep recording off until lawful and quarantine what is recorded', () => {
  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', async () => {
    // Given no lawful-purpose grant: the host's start is refused, recording stays off.
    const empty = world(null);
    const noGrant = await refusal(
      new VideoRecordingService(empty.prisma, authority(ENABLED)).start(
        hostId,
        LESSON,
        { intent_id: intent(1) },
      ),
    );
    expect(noGrant.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(empty.state.recording).toBeNull();

    // Given a full grant the host starts; the participant notice is active.
    const w = world({ ...GRANT });
    const recordings = new VideoRecordingService(w.prisma, authority(ENABLED));
    const consent = new VideoRecordingConsentService(
      w.prisma,
      authority(ENABLED),
    );
    const started = await recordings.start(hostId, LESSON, {
      intent_id: intent(2),
    });
    expect(started).toMatchObject({ state: 'recording', notice_active: true });

    // When consent is withdrawn while recording, the recording is stopped.
    const afterWithdraw = await consent.withdraw(hostId, LESSON, {
      intent_id: intent(3),
      reason: 'withdrawn',
    });
    expect(afterWithdraw).toMatchObject({
      state: 'emergency_stopped',
      notice_active: false,
      consent: { state: 'withdrawn' },
    });

    // And a fresh start after withdrawal is refused.
    const again = await refusal(
      recordings.start(hostId, LESSON, { intent_id: intent(4) }),
    );
    expect(again.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(again.details).toMatchObject({ withdrawn: true });

    // And accepted bytes enter quarantine; publication is refused.
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      lessonId: LESSON,
      hostUserId: HOST,
    };
    await quarantineAcceptedBytes(w.prisma, scope, {
      recordingId: REC,
      storageObjectRef: 'obj_q_000000001',
      intentId: intent(5),
    });
    expect(w.state.recording?.state).toBe('quarantined');
    expect((await refusal(consent.publish(hostId, REC))).code).toBe(
      ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED,
    );
    expect(
      quarantinedRecordingReleasable({
        state: 'quarantined',
        authorizationWithdrawn: true,
        publicationFlowAvailable: true,
      }),
    ).toBe(false);
    expect(w.audits).toEqual(
      expect.arrayContaining([
        'lms.recording.started',
        'lms.recording.withdrawn',
        'lms.recording.emergency_stopped',
        'lms.recording.quarantined',
      ]),
    );

    // And a learner who was absent obtains no recording-access grant.
    expect(recordingAccessForAbsentLearner()).toBe(false);
  });

  it('US-72.4: the emergency stop ends recording immediately and the stopped recording can only move into quarantine', async () => {
    const w = world({ ...GRANT });
    const recordings = new VideoRecordingService(w.prisma, authority(ENABLED));
    await recordings.start(hostId, LESSON, { intent_id: intent(6) });
    const stopped = await recordings.emergencyStop(hostId, LESSON, {
      intent_id: intent(7),
      reason: 'unsafe content',
    });
    expect(stopped.state).toBe('emergency_stopped');
    expect(w.state.recording).toMatchObject({
      emergency_stopped_by: HOST,
      emergency_stop_cause: 'emergency_stop',
    });
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      lessonId: LESSON,
      hostUserId: HOST,
    };
    await quarantineAcceptedBytes(w.prisma, scope, {
      recordingId: REC,
      storageObjectRef: 'obj_q_000000002',
      intentId: intent(8),
    });
    expect(w.state.recording?.state).toBe('quarantined');
  });

  it('US-72.4: the state view never exposes a storage location or raw URL', async () => {
    const w = world({ ...GRANT });
    const recordings = new VideoRecordingService(w.prisma, authority(ENABLED));
    await recordings.start(hostId, LESSON, { intent_id: intent(9) });
    w.state.recording = {
      id: REC,
      state: 'quarantined',
      storage_object_ref: 'obj_q_000000003',
    };
    const view = await recordings.stop(hostId, LESSON, {
      intent_id: intent(1),
    });
    const body = JSON.stringify(view);
    expect(body).not.toContain('obj_q_000000003');
    expect(body).not.toMatch(/https?:\/\//);
    expect(view.quarantined).toBe(true);
  });

  it('US-72.4: with the record operation disabled (release 1) recording is off whatever the grant', async () => {
    const w = world({ ...GRANT });
    const error = await refusal(
      new VideoRecordingService(w.prisma, authority(null)).start(
        hostId,
        LESSON,
        { intent_id: intent(2) },
      ),
    );
    expect(error.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(w.prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
  });
});
