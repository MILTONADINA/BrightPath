import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { MaterialDownloadQueryDto } from './dto/material-download-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { LmsFilesOffGuard } from './lms-files-off.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsContentConfigController } from './lms-content-config.controller';
import { LmsContentConfigService } from './lms-content-config.service';
import { ForbiddenException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { VideoProviderProfileFacts } from '../common/graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  NoAdmittedRecordingOperation,
  NoVideoRecordingCapabilityGrants,
  VideoRecordingAuthority,
} from './video-recording/video-recording-authority.helper';
import { VideoRecordingConsentController } from './video-recording/video-recording-consent.controller';
import { VideoRecordingConsentService } from './video-recording/video-recording-consent.service';
import { VideoRecordingController } from './video-recording/video-recording.controller';
import { VideoRecordingIdempotencyKeyGuard } from './video-recording/video-recording-idempotency.guard';
import {
  quarantineAcceptedBytes,
  recordingAccessForAbsentLearner,
} from './video-recording/video-recording-quarantine.helper';
import { VideoRecordingService } from './video-recording/video-recording.service';

describe('LmsMaterialsWriteController', () => {
  let controller: LmsMaterialsWriteController;
  let prisma: any;
  let drafts: { editDraft: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsWriteController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            course_materials: {
              findFirst: jest.fn(),
              updateMany: jest.fn(),
            },
          },
        },
        {
          provide: LmsMaterialDraftService,
          useValue: { editDraft: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    drafts = module.get(LmsMaterialDraftService);

    controller = module.get(LmsMaterialsWriteController);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== PATCH /lms/materials/:id ==========
  describe('editDraft (FR-009: the publish toggle is replaced by versioned publication)', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('FR-009: delegates a draft edit with the caller actor, never a visibility toggle', async () => {
      drafts.editDraft.mockResolvedValue({
        id: 'm1',
        state: 'draft',
        version_no: 1,
      });

      const result = await controller.editDraft(
        'm1',
        { base_version: 1, title: 'Updated' },
        req,
      );

      expect(drafts.editDraft).toHaveBeenCalledWith(
        {
          tenantId: 't1',
          userId: 'u1',
          roleRows: [{ role: 'teacher', organization_id: 'o1' }],
        },
        'm1',
        { base_version: 1, title: 'Updated' },
      );
      expect(result).toEqual({ id: 'm1', state: 'draft', version_no: 1 });
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    });

    it('FR-009: rejects with 403 and touches nothing when the tenant is absent', () => {
      expect(() =>
        controller.editDraft('m1', { base_version: 0 }, {} as any),
      ).toThrow(ForbiddenException);
      expect(drafts.editDraft).not.toHaveBeenCalled();
    });

    it('FR-009: surfaces a service refusal (published versions are immutable)', async () => {
      drafts.editDraft.mockRejectedValue(new NotFoundException());
      await expect(
        controller.editDraft('m1', { base_version: 1 }, req),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  // ========== GET /lms/materials/:id/download (files off in release 1) ==========
  describe('getDownloadUrl (FR-008 / FR-009 / US-66.5: files off)', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('is guarded by LmsFilesOffGuard', () => {
      const guards = Reflect.getMetadata(
        '__guards__',
        LmsMaterialsWriteController.prototype.getDownloadUrl,
      );
      expect(guards).toContain(LmsFilesOffGuard);
    });

    it('answers RELEASE.OPERATION.DISABLED and never reads a material', async () => {
      const err = await controller.getDownloadUrl('m1', req).catch((e) => e);
      expect(err).toBeInstanceOf(DomainException);
      expect(err.getStatus()).toBe(404);
      expect(err.getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
    });

    it('still rejects a client filePath query with 400 (no client storage path)', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          { filePath: 't1/materials/x.pdf' },
          { type: 'query', metatype: MaterialDownloadQueryDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });
});

describe('BPB-LMS-CONTENT D4 joined journey', () => {
  const rowsFor = (state: string) => ({
    id: 'm1',
    tenant_id: 't1',
    organization_id: 'o1',
    uploaded_by: 'u1',
    title: 'Notes',
    category: 'notes',
    description: null,
    description_locale: null,
    uploader_assignment_version: 'sa1:x',
    publication_state: state,
    publication_version_no: 3,
  });
  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
  } as never;

  it('BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const registry = {
      host: 'learn.example.org',
      allow_subdomains: false,
      path_prefix: '/',
      redirect_policy: 'none',
      tracking_params_allowed: false,
      age_safety_status: 'approved',
      accessibility_status: 'approved',
      link_status: 'available',
      alternative_url: null,
    };
    const prisma: any = {
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([registry]),
      },
    };
    const controller = new LmsContentConfigController(
      new LmsContentConfigService(prisma),
    );
    const scoped = {
      user: { sub: 'u1', tenant_id: 't1' },
      organizationScope: { tenantWide: false, organizationIds: ['o1'] },
    } as never;
    const check = (external_url: string) =>
      controller.validateExternalResource(scoped, { external_url });
    await expect(
      check('https://learn.example.org/a?next=https://tracker.invalid/x'),
    ).resolves.toMatchObject({ accepted: false, reason: 'EXTERNAL_REDIRECT' });
    await expect(check('https://tracker.invalid/a')).resolves.toMatchObject({
      accepted: false,
      reason: 'EXTERNAL_NOT_APPROVED',
    });
    registry.accessibility_status = 'unreviewed';
    await expect(check('https://learn.example.org/a')).resolves.toMatchObject({
      accepted: false,
      reason: 'EXTERNAL_ACCESSIBILITY',
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('BP-BLUEPRINT-0633-AC-001: Withdraw material or revoke audience membership after publication', async () => {
    const prisma: any = {
      course_materials: {
        findFirst: jest.fn().mockResolvedValue(rowsFor('published')),
        updateMany: jest.fn(),
      },
    };
    const controller = new LmsMaterialsWriteController(
      new LmsMaterialDraftService(prisma),
    );
    // a published version is immutable: the edit route answers 409 and writes nothing
    await expect(
      controller.editDraft('m1', { base_version: 3, title: 'Changed' }, req),
    ).rejects.toMatchObject({
      status: 409,
      response: { code: 'LMS.MATERIAL.PUBLISHED_IMMUTABLE' },
    });
    prisma.course_materials.findFirst.mockResolvedValue(rowsFor('withdrawn'));
    await expect(
      controller.editDraft('m1', { base_version: 3, title: 'Changed' }, req),
    ).rejects.toMatchObject({ status: 409 });
    expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D4 anchor, FR-004 / US-72.4: the joined
// recording journey through the recording and consent controllers into their
// services, against an in-memory recording partition. Written, not run
// (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_TENANT = '11111111-1111-4111-8111-111111111111';
const V72_SCHOOL = '22222222-2222-4222-8222-222222222222';
const V72_LESSON = '33333333-3333-4333-8333-333333333333';
const V72_HOST = '44444444-4444-4444-8444-444444444444';
const V72_DPO = '55555555-5555-4555-8555-555555555555';
const v72Intent = (n: number) =>
  `66666666-6666-4666-8666-6666666666${String(n).padStart(2, '0')}`;

const V72_RECORD_ENABLED: VideoProviderProfileFacts = {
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

type V72Row = Record<string, any>;
const v72Matches = (row: V72Row, where: V72Row = {}) =>
  Object.entries(where).every(([k, v]) => (row[k] ?? null) === v);

/** In-memory recording partition: findFirst returns the most recent match. */
function v72Partition() {
  const grants: V72Row[] = [];
  const recordings: V72Row[] = [];
  const audits: V72Row[] = [];
  const latest = (rows: V72Row[], where: V72Row) =>
    [...rows].reverse().find((r) => v72Matches(r, where)) ?? null;
  const update = (rows: V72Row[]) =>
    jest.fn(async ({ where, data }: V72Row) => {
      const hit = rows.filter((r) => v72Matches(r, where));
      hit.forEach((r) => Object.assign(r, data));
      return { count: hit.length };
    });
  const prisma: V72Row = {
    grants,
    recordings,
    audits,
    lms_lessons: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        where.id === V72_LESSON && where.tenant_id === V72_TENANT
          ? {
              id: V72_LESSON,
              organization_id: V72_SCHOOL,
              scheduling_teacher_id: V72_HOST,
            }
          : null,
      ),
    },
    lms_recording_authorizations: {
      findFirst: jest.fn(async ({ where }: V72Row) => latest(grants, where)),
      create: jest.fn(async ({ data }: V72Row) => {
        const row = {
          id: `grant-${grants.length + 1}`,
          withdrawn_at: null,
          ...data,
        };
        grants.push(row);
        return row;
      }),
      updateMany: update(grants),
    },
    lms_recordings: {
      findFirst: jest.fn(async ({ where }: V72Row) =>
        latest(recordings, where),
      ),
      create: jest.fn(async ({ data }: V72Row) => {
        const row = {
          id: `rec-${recordings.length + 1}`,
          storage_object_ref: null,
          ...data,
        };
        recordings.push(row);
        return row;
      }),
      updateMany: update(recordings),
    },
    ...auditFactsFake(),
    audit_logs: {
      create: jest.fn(async ({ data }: V72Row) => {
        audits.push(data);
        return data;
      }),
    },
  };
  prisma.$transaction = jest.fn(async (fn: (tx: V72Row) => unknown) =>
    fn(prisma),
  );
  return prisma;
}

function v72Controllers(prisma: V72Row, authority: VideoRecordingAuthority) {
  return {
    recording: new VideoRecordingController(
      new VideoRecordingService(prisma as never, authority),
    ),
    consent: new VideoRecordingConsentController(
      new VideoRecordingConsentService(prisma as never, authority),
    ),
  };
}

const v72Req = (actorId: string): any => ({
  user: { sub: actorId, tenant_id: V72_TENANT },
});

async function v72Refused(
  run: () => Promise<unknown>,
): Promise<DomainException> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('BPB-LMS-VIDEO-PROVIDER D4 joined journey', () => {
  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', async () => {
    // Every recording transition is an effectful route behind the
    // Idempotency-Key guard.
    for (const target of [
      VideoRecordingController,
      VideoRecordingConsentController,
    ]) {
      expect(Reflect.getMetadata(GUARDS_METADATA, target)).toContain(
        VideoRecordingIdempotencyKeyGuard,
      );
    }
    const keyGuard = new VideoRecordingIdempotencyKeyGuard();
    const keyCtx = (headers: Record<string, string>) =>
      ({
        switchToHttp: () => ({ getRequest: () => ({ headers }) }),
      }) as unknown as ExecutionContext;
    expect(() => keyGuard.canActivate(keyCtx({}))).toThrow(DomainException);

    // Release 1: the record operation is listed by no profile, so POST start
    // is refused before any lesson read, whatever the caller holds.
    const release1 = v72Partition();
    const closed = v72Controllers(
      release1,
      new VideoRecordingAuthority(
        new NoVideoRecordingCapabilityGrants(),
        new NoAdmittedRecordingOperation(),
      ),
    );
    expect(
      (
        await v72Refused(() =>
          closed.recording.start(v72Req(V72_HOST), V72_LESSON, {
            intent_id: v72Intent(1),
          }),
        )
      ).code,
    ).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(release1.lms_lessons.findFirst).not.toHaveBeenCalled();

    // With the operation admitted and capabilities granted (to reach the
    // domain path only), walk the journey against one partition.
    const prisma = v72Partition();
    const school: ActorOrganizationScope = {
      tenantWide: false,
      organizationIds: [V72_SCHOOL],
    };
    const authority = new VideoRecordingAuthority(
      { grantedScope: () => Promise.resolve(school) },
      { recordOperationFacts: () => Promise.resolve(V72_RECORD_ENABLED) },
    );
    const { recording, consent } = v72Controllers(prisma, authority);

    // Given no lawful-purpose or participant-notice grant exists: start refused.
    let refusal = await v72Refused(() =>
      recording.start(v72Req(V72_HOST), V72_LESSON, {
        intent_id: v72Intent(2),
      }),
    );
    expect(refusal.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(refusal.details?.missing).toEqual(
      expect.arrayContaining(['lawful_basis', 'participant_notice']),
    );
    expect(prisma.recordings).toHaveLength(0);

    // A grant missing captions alone still keeps recording disabled.
    await consent.grant(v72Req(V72_DPO), V72_LESSON, {
      intent_id: v72Intent(3),
      lawful_basis_ref: 'lawful-basis-1',
      notice_ref: 'notice-record-1',
      minor_protection_ref: 'minor-protect-1',
      retention_ref: 'retention-ok-1',
      provider_controls_ref: 'provider-ctl-1',
      emergency_stop_ref: 'estop-runbook-1',
    });
    refusal = await v72Refused(() =>
      recording.start(v72Req(V72_HOST), V72_LESSON, {
        intent_id: v72Intent(4),
      }),
    );
    expect(refusal.details?.missing).toEqual(['caption_or_transcript']);

    // A complete grant: the host starts recording with a visible notice.
    const granted = await consent.grant(v72Req(V72_DPO), V72_LESSON, {
      intent_id: v72Intent(5),
      lawful_basis_ref: 'lawful-basis-1',
      notice_ref: 'notice-record-1',
      minor_protection_ref: 'minor-protect-1',
      retention_ref: 'retention-ok-1',
      caption_ref: 'caption-ref-01',
      provider_controls_ref: 'provider-ctl-1',
      emergency_stop_ref: 'estop-runbook-1',
    });
    expect(granted.state).toBe('off'); // recording stays off until the host starts it
    // Only the current lesson host may start: another capability holder lacks host authority.
    refusal = await v72Refused(() =>
      recording.start(v72Req(V72_DPO), V72_LESSON, { intent_id: v72Intent(6) }),
    );
    expect(refusal.details?.missing).toEqual(['host_authority']);
    const started = await recording.start(v72Req(V72_HOST), V72_LESSON, {
      intent_id: v72Intent(7),
    });
    expect(started).toMatchObject({
      state: 'recording',
      notice_active: true,
      quarantined: false,
    });

    // The emergency stop ends recording immediately.
    const stopped = await recording.emergencyStop(v72Req(V72_DPO), V72_LESSON, {
      intent_id: v72Intent(8),
      reason: 'safeguarding concern',
    });
    expect(stopped).toMatchObject({
      state: 'emergency_stopped',
      notice_active: false,
    });
    expect(prisma.recordings[0]).toMatchObject({
      state: 'emergency_stopped',
      emergency_stopped_by: V72_DPO,
    });

    // The accepted bytes enter quarantine; publication is refused and nothing
    // leaves quarantine.
    const scope = {
      tenantId: V72_TENANT,
      organizationId: V72_SCHOOL,
      lessonId: V72_LESSON,
      hostUserId: V72_HOST,
    };
    await quarantineAcceptedBytes(prisma as never, scope, {
      recordingId: prisma.recordings[0].id,
      storageObjectRef: 'obj_rec_00000001',
      intentId: v72Intent(9),
    });
    expect(prisma.recordings[0].state).toBe('quarantined');
    refusal = await v72Refused(() =>
      consent.publish(v72Req(V72_HOST), prisma.recordings[0].id, {
        intent_id: v72Intent(10),
      }),
    );
    expect(refusal.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.recordings[0].state).toBe('quarantined');

    // Recording again, then consent is withdrawn while it runs: it is stopped.
    await recording.start(v72Req(V72_HOST), V72_LESSON, {
      intent_id: v72Intent(11),
    });
    expect(prisma.recordings[1].state).toBe('recording');
    const afterWithdrawal = await consent.withdraw(
      v72Req(V72_DPO),
      V72_LESSON,
      {
        intent_id: v72Intent(12),
        reason: 'guardian objected',
      },
    );
    expect(afterWithdrawal).toMatchObject({
      state: 'emergency_stopped',
      consent: { state: 'withdrawn' },
    });
    expect(prisma.recordings[1]).toMatchObject({
      state: 'emergency_stopped',
      emergency_stop_cause: 'consent_withdrawn',
    });
    expect(
      prisma.grants.every((g: V72Row) => g.withdrawn_at instanceof Date),
    ).toBe(true);

    // After withdrawal the host cannot start recording again.
    refusal = await v72Refused(() =>
      recording.start(v72Req(V72_HOST), V72_LESSON, {
        intent_id: v72Intent(13),
      }),
    );
    expect(refusal.details).toMatchObject({ withdrawn: true });
    expect(prisma.recordings).toHaveLength(2);

    // Every recording-partition write is tenant-, school- and lesson-scoped and
    // audited in the same transaction without the reason text.
    for (const row of [...prisma.recordings, ...prisma.grants]) {
      expect(row).toMatchObject({
        tenant_id: V72_TENANT,
        organization_id: V72_SCHOOL,
        lesson_id: V72_LESSON,
      });
    }
    expect(prisma.audits.map((a: V72Row) => a.action)).toEqual(
      expect.arrayContaining([
        'lms.recording.authorized',
        'lms.recording.started',
        'lms.recording.emergency_stopped',
        'lms.recording.quarantined',
        'lms.recording.withdrawn',
      ]),
    );
    expect(JSON.stringify(prisma.audits)).not.toMatch(
      /safeguarding|guardian objected|obj_rec_/,
    );

    // A learner who was absent obtains no recording-access grant by absence.
    expect(recordingAccessForAbsentLearner()).toBe(false);
  });
});
