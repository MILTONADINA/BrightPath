import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RECORDING_REQUIREMENTS,
  type VideoProviderProfileFacts,
} from '../common/graph-lms-video-provider-policy-helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { VideoRecordingAuthority } from './video-recording/video-recording-authority.helper';
import { RECORDING_CAPABILITY } from './video-recording/video-recording.capability-refs';
import { VideoRecordingConsentService } from './video-recording/video-recording-consent.service';
import {
  quarantineAcceptedBytes,
  quarantinedRecordingReleasable,
  recordingAccessForAbsentLearner,
} from './video-recording/video-recording-quarantine.helper';
import { VideoRecordingService } from './video-recording/video-recording.service';

const D = new Date('2026-01-01T00:00:00.000Z');

function materialRow(over: Record<string, unknown> = {}) {
  return {
    id: 'm1',
    tenant_id: 't1',
    organization_id: 'o1',
    course_id: 'c1',
    subject_id: null,
    class_id: null,
    title: 'Notes',
    description: 'desc',
    material_type: 'document',
    file_url: 'https://x/f',
    external_url: null,
    file_size_bytes: BigInt(2048),
    duration_seconds: 60,
    uploaded_by: 'u1',
    visibility: 'students_only',
    display_order: 3,
    created_at: D,
    updated_at: D,
    ...over,
  };
}

describe('LmsMaterialsCreateService', () => {
  let service: LmsMaterialsCreateService;
  let prisma: any;
  let storage: { upload: jest.Mock; getPublicUrl: jest.Mock };
  let storageFrom: jest.Mock;
  let supabase: any;
  const AUTHOR_ROWS = [{ role: 'teacher', organization_id: null }];

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'o1' }]) },
      course_materials: { create: jest.fn() },
      // R67: assertLmsRefsInTenant findFirst-validates course/subject/class in
      // the caller's tenant. Default: each resolves (guard passes); the
      // foreign-ref test overrides with null.
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
      classes: { findFirst: jest.fn().mockResolvedValue({ id: 'cl1' }) },
    };
    storage = {
      upload: jest.fn(),
      getPublicUrl: jest.fn(),
    };
    storageFrom = jest.fn().mockReturnValue(storage);
    supabase = {
      getClient: () => ({ storage: { from: storageFrom } }),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsMaterialsCreateService,
        { provide: PrismaService, useValue: prisma },
        { provide: SupabaseService, useValue: supabase },
      ],
    }).compile();
    service = module.get(LmsMaterialsCreateService);
  });

  afterEach(() => jest.clearAllMocks());

  const file = {
    originalname: 'my file!.pdf',
    mimetype: 'application/pdf',
    buffer: Buffer.from('data'),
    size: 4,
  };

  describe('create', () => {
    it('returns null when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(
        await service.create('u1', {
          title: 't',
          material_type: 'document',
        }),
      ).toBeNull();
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('throws 400 when the tenant has no organization', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.organizations.findMany.mockResolvedValue([]);
      await expect(
        service.create(
          'u1',
          { title: 't', material_type: 'document', visibility: 'draft' },
          AUTHOR_ROWS,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('refuses a client-chosen Storage key as file_url (INV-STORAGE-003)', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      for (const fileUrl of [
        't1/lms-materials/victim-uuid-syllabus.pdf',
        'https://proj.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-notes.pdf',
      ]) {
        await expect(
          service.create(
            'u1',
            {
              title: 'Notes',
              material_type: 'document',
              file_url: fileUrl,
              course_id: 'c1',
            },
            AUTHOR_ROWS,
          ),
        ).rejects.toThrow('Storage keys are server-minted');
      }
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it("R67: rejects a create referencing another tenant's subject (FK-tenant guard)", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.subjects.findFirst.mockResolvedValueOnce(null); // foreign subject
      await expect(
        service.create('u1', {
          title: 't',
          material_type: 'document',
          subject_id: 'foreign',
          visibility: 'draft',
        }),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('persists with tenant/org/uploaded_by from server and maps the row', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(materialRow());
      const out = await service.create(
        'u1',
        {
          title: 'Notes',
          description: 'desc',
          material_type: 'document',
          file_url: 'https://x/f',
          course_id: 'c1',
          visibility: 'students_only',
          file_size_bytes: 2048,
          duration_seconds: 60,
          display_order: 3,
        },
        AUTHOR_ROWS,
      );
      const data = prisma.course_materials.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('t1');
      expect(data.organization_id).toBe('o1');
      expect(data.uploaded_by).toBe('u1');
      expect(typeof data.file_size_bytes).toBe('bigint');
      expect(out).toMatchObject({
        id: 'm1',
        file_size_bytes: 2048,
        created_at: D.toISOString(),
        visibility: 'students_only',
      });
    });

    it('defaults optional fields and null file size when omitted', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(
        materialRow({
          file_size_bytes: null,
          duration_seconds: null,
          display_order: null,
          visibility: 'draft',
          description: null,
          file_url: null,
        }),
      );
      const out = await service.create(
        'u1',
        {
          title: 'Notes',
          material_type: 'link',
          visibility: 'draft',
        },
        AUTHOR_ROWS,
      );
      const data = prisma.course_materials.create.mock.calls[0][0].data;
      expect(data.file_size_bytes).toBeNull();
      expect(data.visibility).toBe('draft');
      expect(data.description).toBeNull();
      expect(out).toMatchObject({
        file_size_bytes: null,
        visibility: 'draft',
      });
    });

    it('rejects ambiguous student-visible material with no class or course audience', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });

      await expect(
        service.create('u1', {
          title: 'Unscoped visible material tag',
          material_type: 'document',
          visibility: 'students_only',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('preserves course-only published material creation', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(
        materialRow({
          id: 'course-create-tag',
          course_id: 'course-tag',
          class_id: null,
        }),
      );

      const result = await service.create(
        'u1',
        {
          title: 'Course-only visible tag',
          material_type: 'document',
          course_id: 'course-tag',
          visibility: 'students_only',
        },
        AUTHOR_ROWS,
      );

      expect(result?.id).toBe('course-create-tag');
      expect(
        prisma.course_materials.create.mock.calls[0][0].data,
      ).toMatchObject({
        course_id: 'course-tag',
        class_id: null,
        visibility: 'students_only',
      });
    });
  });

  describe('uploadFile', () => {
    it('throws 400 when no file is provided', async () => {
      await expect(service.uploadFile('u1', undefined)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws 400 when the file exceeds the size ceiling', async () => {
      const big = {
        ...file,
        size: 60 * 1024 * 1024,
        buffer: Buffer.alloc(1),
      };
      await expect(service.uploadFile('u1', big)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws 400 when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      await expect(service.uploadFile('u1', file)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });

    it('throws 500 when storage upload fails', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      storage.upload.mockResolvedValue({ error: { message: 'boom' } });
      await expect(service.uploadFile('u1', file)).rejects.toBeInstanceOf(
        InternalServerErrorException,
      );
    });

    it('uploads to a tenant-scoped sanitised path and returns the public url', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      storage.upload.mockResolvedValue({ error: null });
      storage.getPublicUrl.mockReturnValue({
        data: { publicUrl: 'https://cdn/x' },
      });
      const out = await service.uploadFile('u1', file);
      const path = storage.upload.mock.calls[0][0];
      expect(path).toMatch(/^t1\/lms-materials\//);
      expect(path).toContain('my_file_.pdf');
      expect(out).toEqual({ url: 'https://cdn/x' });
      // Literal, not the shared constant: the delete path asserts the same
      // literal, so renaming the bucket on one side alone fails a spec instead
      // of silently orphaning every uploaded object.
      expect(storageFrom).toHaveBeenCalledWith('uploads');
    });

    it('sanitises a script-capable stored Content-Type (stored-XSS guard)', async () => {
      // `uploads` is a public bucket; an image/svg+xml object would execute
      // inline on the storage origin — store it as a non-rendering type.
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      storage.upload.mockResolvedValue({ error: null });
      storage.getPublicUrl.mockReturnValue({
        data: { publicUrl: 'https://cdn/x' },
      });
      await service.uploadFile('u1', { ...file, mimetype: 'image/svg+xml' });
      expect(storage.upload.mock.calls[0][2].contentType).toBe(
        'application/octet-stream',
      );
    });
  });
});

// ---------------------------------------------------------------------------
// Feature 72 (BPB-LMS-VIDEO-PROVIDER) D3 anchor, FR-004 / US-72.4: recording
// authority, emergency stop and quarantine primitives, plus the course-material
// write path that must never become a side door around quarantine.
// Written, not run (owner order 2026-11-10).
// ---------------------------------------------------------------------------

const V72_TENANT = '11111111-1111-4111-8111-111111111111';
const V72_SCHOOL = '22222222-2222-4222-8222-222222222222';
const V72_LESSON = '33333333-3333-4333-8333-333333333333';
const V72_HOST = '44444444-4444-4444-8444-444444444444';
const V72_OTHER = '55555555-5555-4555-8555-555555555555';
const V72_INTENT = '66666666-6666-4666-8666-666666666666';
const V72_GRANT = '77777777-7777-4777-8777-777777777777';
const V72_REC = '88888888-8888-4888-8888-888888888888';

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

const V72_FULL_GRANT = {
  id: V72_GRANT,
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

function v72RecordingPrisma() {
  const prisma: any = {
    lms_lessons: {
      findFirst: jest.fn().mockResolvedValue({
        id: V72_LESSON,
        organization_id: V72_SCHOOL,
        scheduling_teacher_id: V72_HOST,
      }),
    },
    lms_recording_authorizations: {
      findFirst: jest.fn().mockResolvedValue(V72_FULL_GRANT),
      create: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    lms_recordings: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: V72_REC, state: 'recording' }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

function v72Authority(record: VideoProviderProfileFacts | null) {
  const school: ActorOrganizationScope = { tenantWide: false, organizationIds: [V72_SCHOOL] };
  return new VideoRecordingAuthority(
    { grantedScope: () => Promise.resolve(school) },
    { recordOperationFacts: () => Promise.resolve(record) },
  );
}

async function v72Refusal(run: () => Promise<unknown>): Promise<DomainException> {
  try {
    await run();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('BPB-LMS-VIDEO-PROVIDER D3 server primitives', () => {
  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', async () => {
    const host = { tenantId: V72_TENANT, actorId: V72_HOST };
    const start = { intent_id: V72_INTENT };

    // Given no separate lawful-purpose or participant-notice grant exists.
    let prisma = v72RecordingPrisma();
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue(null);
    let refusal = await v72Refusal(() =>
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(host, V72_LESSON, start),
    );
    expect(refusal.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(refusal.details?.missing).toEqual(
      RECORDING_REQUIREMENTS.filter((r) => r !== 'host_authority'),
    );
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();

    // Or the grant was withdrawn: recording stays off.
    prisma = v72RecordingPrisma();
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue({
      ...V72_FULL_GRANT,
      withdrawn_at: new Date('2026-11-02T08:00:00Z'),
    });
    refusal = await v72Refusal(() =>
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(host, V72_LESSON, start),
    );
    expect(refusal.details).toMatchObject({ withdrawn: true, missing: ['lawful_basis'] });
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();

    // A withdrawal that commits between the verdict and the grant lock still
    // refuses the start inside the transaction.
    prisma = v72RecordingPrisma();
    prisma.lms_recording_authorizations.updateMany.mockResolvedValue({ count: 0 });
    refusal = await v72Refusal(() =>
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(host, V72_LESSON, start),
    );
    expect(refusal.details).toMatchObject({ withdrawn: true });
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();

    // Independently omitting host authority, minor protection, retention,
    // captions/transcript, provider controls or the emergency stop each keeps
    // recording disabled.
    const omissions: [string, Record<string, unknown>, string][] = [
      ['minor_protection', { minor_protection_ref: null }, V72_HOST],
      ['retention', { retention_ref: null }, V72_HOST],
      ['caption_or_transcript', { caption_ref: null }, V72_HOST],
      ['provider_controls', { provider_controls_ref: null }, V72_HOST],
      ['emergency_stop', { emergency_stop_ref: null }, V72_HOST],
      ['host_authority', {}, V72_OTHER],
    ];
    for (const [requirement, patch, actorId] of omissions) {
      prisma = v72RecordingPrisma();
      prisma.lms_recording_authorizations.findFirst.mockResolvedValue({ ...V72_FULL_GRANT, ...patch });
      refusal = await v72Refusal(() =>
        new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(
          { tenantId: V72_TENANT, actorId },
          V72_LESSON,
          start,
        ),
      );
      expect(refusal.details?.missing).toEqual([requirement]);
      expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
    }

    // Recording was running when consent was withdrawn: it is stopped.
    prisma = v72RecordingPrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({ id: V72_REC, state: 'recording' });
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue({ ...V72_FULL_GRANT, withdrawn_at: new Date() });
    const withdrawn = await new VideoRecordingConsentService(prisma, v72Authority(null)).withdraw(
      { tenantId: V72_TENANT, actorId: V72_OTHER },
      V72_LESSON,
      { intent_id: V72_INTENT, reason: 'guardian objected' },
    );
    expect(withdrawn.state).toBe('emergency_stopped');
    expect(withdrawn.notice_active).toBe(false);
    expect(prisma.lms_recordings.updateMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: V72_TENANT, organization_id: V72_SCHOOL, lesson_id: V72_LESSON, id: V72_REC, state: 'recording' },
      data: { state: 'emergency_stopped', emergency_stop_cause: 'consent_withdrawn' },
    });

    // The emergency stop ends recording immediately, even with `record` disabled.
    prisma = v72RecordingPrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({ id: V72_REC, state: 'recording' });
    const stopped = await new VideoRecordingService(prisma, v72Authority(null)).emergencyStop(host, V72_LESSON, {
      intent_id: V72_INTENT,
      reason: 'safeguarding concern',
    });
    expect(stopped.state).toBe('emergency_stopped');
    expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: V72_TENANT,
      school_id: V72_SCHOOL,
      action: 'lms.recording.emergency_stopped',
    });

    // Accepted bytes enter quarantine by opaque reference only.
    prisma = v72RecordingPrisma();
    const scope = { tenantId: V72_TENANT, organizationId: V72_SCHOOL, lessonId: V72_LESSON, hostUserId: V72_HOST };
    prisma.lms_recordings.findFirst.mockResolvedValue({ id: V72_REC, state: 'emergency_stopped', storage_object_ref: null });
    await expect(
      quarantineAcceptedBytes(prisma, scope, { recordingId: V72_REC, storageObjectRef: 'obj_rec_00000001', intentId: V72_INTENT }),
    ).resolves.toEqual({ recording_id: V72_REC, state: 'quarantined' });
    expect(prisma.lms_recordings.updateMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: V72_TENANT, organization_id: V72_SCHOOL, lesson_id: V72_LESSON, state: 'emergency_stopped' },
      data: { state: 'quarantined', storage_object_ref: 'obj_rec_00000001' },
    });
    expect(
      (
        await v72Refusal(() =>
          quarantineAcceptedBytes(prisma, scope, {
            recordingId: V72_REC,
            storageObjectRef: 'https://bucket.example.test/raw.mp4',
            intentId: V72_INTENT,
          }),
        )
      ).code,
    ).toBe(ErrorCode.VALIDATION_FIELD_INVALID);

    // Quarantined bytes do not leave quarantine: publication is refused before
    // any read, and a withdrawn grant blocks release even once a flow exists.
    prisma = v72RecordingPrisma();
    refusal = await v72Refusal(() =>
      new VideoRecordingConsentService(prisma, v72Authority(V72_RECORD_ENABLED)).publish(host, V72_REC),
    );
    expect(refusal.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_recordings.findFirst).not.toHaveBeenCalled();
    expect(
      quarantinedRecordingReleasable({ state: 'quarantined', authorizationWithdrawn: true, publicationFlowAvailable: true }),
    ).toBe(false);
    expect(
      quarantinedRecordingReleasable({ state: 'quarantined', authorizationWithdrawn: false, publicationFlowAvailable: false }),
    ).toBe(false);

    // A learner who was absent obtains no recording-access grant by absence.
    expect(recordingAccessForAbsentLearner()).toBe(false);

    // The course-material write path is no side door around quarantine: a raw
    // recording or signed storage URL is rejected before any write.
    const materialsPrisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: V72_TENANT }) },
      organizations: { findMany: jest.fn() },
      course_materials: { create: jest.fn() },
      courses: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
    };
    const materials = new LmsMaterialsCreateService(materialsPrisma as never, {} as never);
    for (const smuggled of [
      { recording_url: 'https://cdn.example.test/raw/recording.mp4' },
      { external_url: 'https://bucket.example.test/rec.mp4?X-Amz-Signature=abc&X-Amz-Expires=600' },
    ]) {
      const error = await v72Refusal(() =>
        materials.create(V72_HOST, {
          title: 'Lesson recording',
          material_type: 'video',
          course_id: 'c1',
          ...smuggled,
        } as never),
      );
      expect(error.code).toBe(ErrorCode.LMS_VIDEO_CONTRACT_SECRET_REJECTED);
    }
    expect(materialsPrisma.course_materials.create).not.toHaveBeenCalled();
    expect(materialsPrisma.courses.findFirst).not.toHaveBeenCalled();
  });
});
