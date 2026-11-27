import { ConflictException, type ExecutionContext } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { VideoProviderProfileFacts } from '../../common/graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { LmsVideoRecordingConsentDto } from './dto/lms-video-recording.dto';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
} from './video-recording-authority.helper';
import { RECORDING_CAPABILITY } from './video-recording.capability-refs';
import { VideoRecordingConsentService } from './video-recording-consent.service';
import { VideoRecordingIdempotencyKeyGuard } from './video-recording-idempotency.guard';
import {
  quarantineAcceptedBytes,
  quarantinedRecordingReleasable,
  recordingAccessForAbsentLearner,
} from './video-recording-quarantine.helper';
import { VideoRecordingService } from './video-recording.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LESSON = '33333333-3333-4333-8333-333333333333';
const HOST = '44444444-4444-4444-8444-444444444444';
const OTHER = '55555555-5555-4555-8555-555555555555';
const INTENT = '66666666-6666-4666-8666-666666666666';
const GRANT_ID = '77777777-7777-4777-8777-777777777777';
const REC_ID = '88888888-8888-4888-8888-888888888888';

const ENABLED_RECORD: VideoProviderProfileFacts = {
  operation: 'record',
  release_profile_lists_operation: true,
  provider_ref: 'provider-ref-1',
  account_ref: 'account-ref-1',
  country_code: 'KE',
  age_policy_ref: 'age-policy-1',
  privacy_evidence_ref: 'privacy-ref-1',
  accessibility_evidence_ref: 'a11y-ref-1',
  custody_ref: 'custody-ref-1',
  webhook_reconciliation_ref: 'webhook-ref-1',
  outage_ref: 'outage-ref-1',
  residency_retention_ref: 'residency-1',
  cost_owner_ref: 'cost-owner-1',
  kill_switch_ref: 'kill-switch-1',
  kill_switch_tripped: false,
};

const FULL_GRANT = {
  id: GRANT_ID,
  lawful_basis_ref: 'lawful-basis-1',
  notice_ref: 'notice-record-1',
  minor_protection_ref: 'minor-protect-1',
  retention_ref: 'retention-ok-1',
  caption_ref: 'caption-ref-01',
  provider_controls_ref: 'provider-ctl-1',
  emergency_stop_ref: 'estop-runbook-1',
  granted_at: new Date('2026-11-01T08:00:00Z'),
  withdrawn_at: null as Date | null,
};

const schoolScope: ActorOrganizationScope = {
  tenantWide: false,
  organizationIds: [SCHOOL],
};

function makePrisma() {
  const prisma: any = {
    lms_lessons: {
      findFirst: jest.fn().mockResolvedValue({
        id: LESSON,
        organization_id: SCHOOL,
        scheduling_teacher_id: HOST,
      }),
    },
    lms_recording_authorizations: {
      findFirst: jest.fn().mockResolvedValue(FULL_GRANT),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_recordings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: REC_ID, state: 'recording' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

function authorityWith(
  granted: Partial<Record<string, ActorOrganizationScope>>,
  record: VideoProviderProfileFacts | null,
) {
  return new VideoRecordingAuthority(
    { grantedScope: (_t, _a, cap) => Promise.resolve(granted[cap] ?? null) },
    { recordOperationFacts: () => Promise.resolve(record) },
  );
}

async function codeOf(promise: Promise<unknown>): Promise<string | undefined> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  return undefined;
}

const host = { tenantId: TENANT, actorId: HOST };

describe('FR-004 recording off by default, lawful authority, emergency stop and quarantine', () => {
  it('FR-004: start is refused before any domain read while the record operation is disabled (default sources)', async () => {
    const prisma = makePrisma();
    const authority = new VideoRecordingAuthority(
      new NoVideoRecordingCapabilityGrants(),
      new NoAdmittedRecordingOperation(),
    );
    const service = new VideoRecordingService(prisma, authority);
    expect(
      await codeOf(service.start(host, LESSON, { intent_id: INTENT })),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
  });

  it('FR-004: a kill-switch-tripped profile keeps start refused', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      { ...ENABLED_RECORD, kill_switch_tripped: true },
    );
    const service = new VideoRecordingService(prisma, authority);
    expect(
      await codeOf(service.start(host, LESSON, { intent_id: INTENT })),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
  });

  it('FR-004: with every requirement present the host starts recording, scoped by tenant, school and lesson, with an in-transaction audit row', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      ENABLED_RECORD,
    );
    const view = await new VideoRecordingService(prisma, authority).start(
      host,
      LESSON,
      {
        intent_id: INTENT,
      },
    );
    expect(view).toMatchObject({
      state: 'recording',
      notice_active: true,
      quarantined: false,
    });
    expect(prisma.lms_lessons.findFirst.mock.calls[0][0].where).toMatchObject({
      id: LESSON,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL] },
    });
    expect(prisma.lms_recordings.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      lesson_id: LESSON,
      state: 'recording',
      start_intent_id: INTENT,
    });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      school_id: SCHOOL,
      user_id: HOST,
      action: 'lms.recording.started',
    });
  });

  it.each([
    ['lawful_basis', { lawful_basis_ref: null }],
    ['participant_notice', { notice_ref: null }],
    ['minor_protection', { minor_protection_ref: null }],
    ['retention', { retention_ref: null }],
    ['caption_or_transcript', { caption_ref: null }],
    ['provider_controls', { provider_controls_ref: null }],
    ['emergency_stop', { emergency_stop_ref: null }],
  ])(
    'FR-004: omitting %s alone keeps recording off',
    async (requirement, patch) => {
      const prisma = makePrisma();
      prisma.lms_recording_authorizations.findFirst.mockResolvedValue({
        ...FULL_GRANT,
        ...patch,
      });
      const authority = authorityWith(
        { [RECORDING_CAPABILITY.host]: schoolScope },
        ENABLED_RECORD,
      );
      const error = await new VideoRecordingService(prisma, authority)
        .start(host, LESSON, { intent_id: INTENT })
        .catch((e: DomainException) => e);
      expect((error as DomainException).code).toBe(
        ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED,
      );
      expect((error as DomainException).details?.missing).toContain(
        requirement,
      );
      expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
    },
  );

  it('FR-004: a capability holder who is not the lesson host lacks current host authority', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      ENABLED_RECORD,
    );
    const error = await new VideoRecordingService(prisma, authority)
      .start({ tenantId: TENANT, actorId: OTHER }, LESSON, {
        intent_id: INTENT,
      })
      .catch((e: DomainException) => e);
    expect((error as DomainException).details?.missing).toContain(
      'host_authority',
    );
  });

  it('FR-004: a foreign-school lesson answers the same 404 as an unknown one', async () => {
    const prisma = makePrisma();
    prisma.lms_lessons.findFirst.mockResolvedValue(null);
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      ENABLED_RECORD,
    );
    expect(
      await codeOf(
        new VideoRecordingService(prisma, authority).start(host, LESSON, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
  });

  it('FR-004: emergency stop by an emergency-stop holder records actor, time and reason, even when the operation is disabled', async () => {
    const prisma = makePrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: REC_ID,
      state: 'recording',
    });
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.emergencyStop]: schoolScope },
      null,
    );
    const view = await new VideoRecordingService(
      prisma,
      authority,
    ).emergencyStop({ tenantId: TENANT, actorId: OTHER }, LESSON, {
      intent_id: INTENT,
      reason: 'safeguarding concern',
    });
    expect(view.state).toBe('emergency_stopped');
    expect(view.notice_active).toBe(false);
    const update = prisma.lms_recordings.updateMany.mock.calls[0][0];
    expect(update.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      lesson_id: LESSON,
      id: REC_ID,
      state: 'recording',
    });
    expect(update.data).toMatchObject({
      emergency_stopped_by: OTHER,
      emergency_stop_reason: 'safeguarding concern',
    });
    expect(update.data.emergency_stopped_at).toBeInstanceOf(Date);
    const audit = prisma.audit_logs.create.mock.calls[0][0].data;
    expect(audit.action).toBe('lms.recording.emergency_stopped');
    expect(JSON.stringify(audit.changes)).not.toContain('safeguarding');
  });

  it('FR-004: emergency stop with nothing recording is audited, not an error', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      null,
    );
    const view = await new VideoRecordingService(
      prisma,
      authority,
    ).emergencyStop(host, LESSON, {
      intent_id: INTENT,
      reason: 'precaution',
    });
    expect(view.state).toBe('off');
    expect(
      prisma.audit_logs.create.mock.calls[0][0].data.changes,
    ).toMatchObject({ outcome: 'no_active_recording' });
  });

  it('FR-004: a non-host without the emergency-stop capability cannot stop', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      null,
    );
    expect(
      await codeOf(
        new VideoRecordingService(prisma, authority).emergencyStop(
          { tenantId: TENANT, actorId: OTHER },
          LESSON,
          {
            intent_id: INTENT,
            reason: 'x',
          },
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
  });

  it('FR-004: consent withdrawal is attributable and emergency-stops an active recording', async () => {
    const prisma = makePrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: REC_ID,
      state: 'recording',
    });
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue({
      ...FULL_GRANT,
      withdrawn_at: new Date(),
    });
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.withdraw]: schoolScope },
      null,
    );
    const view = await new VideoRecordingConsentService(
      prisma,
      authority,
    ).withdraw({ tenantId: TENANT, actorId: OTHER }, LESSON, {
      intent_id: INTENT,
      reason: 'guardian objected',
    });
    expect(
      prisma.lms_recording_authorizations.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        tenant_id: TENANT,
        organization_id: SCHOOL,
        lesson_id: LESSON,
        withdrawn_at: null,
      },
      data: { withdrawn_by: OTHER, withdrawal_intent_id: INTENT },
    });
    expect(
      prisma.lms_recordings.updateMany.mock.calls[0][0].data,
    ).toMatchObject({
      state: 'emergency_stopped',
      emergency_stop_cause: 'consent_withdrawn',
    });
    expect(view).toMatchObject({
      state: 'emergency_stopped',
      consent: { state: 'withdrawn' },
    });
  });

  it('FR-004: recording a grant is refused while the record operation is disabled', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.authorize]: schoolScope },
      null,
    );
    const dto = {
      intent_id: INTENT,
      lawful_basis_ref: 'lawful-basis-1',
      notice_ref: 'notice-record-1',
    };
    expect(
      await codeOf(
        new VideoRecordingConsentService(prisma, authority).grant(
          host,
          LESSON,
          dto,
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_lessons.findFirst).not.toHaveBeenCalled();
  });

  it('FR-004: consent refs reject URLs in favor of opaque identities', () => {
    const dto = plainToInstance(LmsVideoRecordingConsentDto, {
      intent_id: INTENT,
      lawful_basis_ref: 'https://counsel.example/basis',
      notice_ref: 'notice-record-1',
      caption_ref: 'https://cdn.example/captions.vtt',
    });
    const fields = validateSync(dto).map((e) => e.property);
    expect(fields).toEqual(
      expect.arrayContaining(['lawful_basis_ref', 'caption_ref']),
    );
  });

  it('FR-004: accepted bytes enter quarantine by opaque ref only; a URL is refused', async () => {
    const prisma = makePrisma();
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      lessonId: LESSON,
      hostUserId: HOST,
    };
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: REC_ID,
      state: 'stopped',
      storage_object_ref: null,
    });
    await expect(
      quarantineAcceptedBytes(prisma, scope, {
        recordingId: REC_ID,
        storageObjectRef: 'obj_rec_00000001',
        intentId: INTENT,
      }),
    ).resolves.toEqual({ recording_id: REC_ID, state: 'quarantined' });
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'lms.recording.quarantined',
      user_id: null,
    });
    expect(
      await codeOf(
        quarantineAcceptedBytes(prisma, scope, {
          recordingId: REC_ID,
          storageObjectRef: 'https://bucket/raw.mp4',
          intentId: INTENT,
        }),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
  });

  it('FR-004: bytes for a still-running recording are refused, never published', async () => {
    const prisma = makePrisma();
    const scope = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      lessonId: LESSON,
      hostUserId: HOST,
    };
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: REC_ID,
      state: 'recording',
      storage_object_ref: null,
    });
    await expect(
      quarantineAcceptedBytes(prisma, scope, {
        recordingId: REC_ID,
        storageObjectRef: 'obj_rec_00000001',
        intentId: INTENT,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-004: publication stays disabled and a learner absence grants nothing', async () => {
    const prisma = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.publish]: schoolScope },
      ENABLED_RECORD,
    );
    expect(
      await codeOf(
        new VideoRecordingConsentService(prisma, authority).publish(
          host,
          REC_ID,
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_recordings.findFirst).not.toHaveBeenCalled();
    expect(
      quarantinedRecordingReleasable({
        state: 'quarantined',
        authorizationWithdrawn: false,
        publicationFlowAvailable: false,
      }),
    ).toBe(false);
    expect(recordingAccessForAbsentLearner()).toBe(false);
  });

  it('FR-004: a transition without an Idempotency-Key is refused', () => {
    const guard = new VideoRecordingIdempotencyKeyGuard();
    const ctx = (headers: Record<string, string>) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ headers }) }),
      }) as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx({}))).toThrow(DomainException);
    expect(guard.canActivate(ctx({ 'idempotency-key': 'k-1' }))).toBe(true);
  });
});

describe('BP-BLUEPRINT-0666-001 FR-004 trace', () => {
  it('BP-BLUEPRINT-0666-001 FR-004: recording is off by default, only the host with every requirement starts it, and a learner absence grants nothing', async () => {
    const off = makePrisma();
    const offService = new VideoRecordingService(
      off,
      new VideoRecordingAuthority(
        new NoVideoRecordingCapabilityGrants(),
        new NoAdmittedRecordingOperation(),
      ),
    );
    expect(
      await codeOf(offService.start(host, LESSON, { intent_id: INTENT })),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(off.lms_recordings.create).not.toHaveBeenCalled();

    const on = makePrisma();
    const authority = authorityWith(
      { [RECORDING_CAPABILITY.start]: schoolScope },
      ENABLED_RECORD,
    );
    const stranger = {
      tenantId: TENANT,
      actorId: '99999999-9999-4999-8999-999999999999',
    };
    expect(
      await codeOf(
        new VideoRecordingService(on, authority).start(stranger, LESSON, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    expect(on.lms_recordings.create).not.toHaveBeenCalled();

    const hostRun = makePrisma();
    const hostAuthority = authorityWith(
      { [RECORDING_CAPABILITY.host]: schoolScope },
      ENABLED_RECORD,
    );
    await new VideoRecordingService(hostRun, hostAuthority).start(
      host,
      LESSON,
      {
        intent_id: INTENT,
      },
    );
    expect(hostRun.lms_recordings.create).toHaveBeenCalledTimes(1);

    const noGrant = makePrisma();
    noGrant.lms_recording_authorizations.findFirst.mockResolvedValue(null);
    expect(
      await codeOf(
        new VideoRecordingService(noGrant, hostAuthority).start(host, LESSON, {
          intent_id: INTENT,
        }),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(noGrant.lms_recordings.create).not.toHaveBeenCalled();

    const notHost = makePrisma();
    expect(
      await codeOf(
        new VideoRecordingService(notHost, hostAuthority).start(
          { tenantId: TENANT, actorId: OTHER },
          LESSON,
          { intent_id: INTENT },
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(notHost.lms_recordings.create).not.toHaveBeenCalled();

    const pub = makePrisma();
    const pubAuthority = authorityWith(
      { [RECORDING_CAPABILITY.publish]: schoolScope },
      ENABLED_RECORD,
    );
    expect(
      await codeOf(
        new VideoRecordingConsentService(pub, pubAuthority).publish(
          host,
          REC_ID,
        ),
      ),
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(recordingAccessForAbsentLearner()).toBe(false);
  });
});
