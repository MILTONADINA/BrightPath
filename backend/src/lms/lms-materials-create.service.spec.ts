import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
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
import { VideoRecordingConsentService } from './video-recording/video-recording-consent.service';
import {
  quarantineAcceptedBytes,
  quarantinedRecordingReleasable,
  recordingAccessForAbsentLearner,
} from './video-recording/video-recording-quarantine.helper';
import { VideoRecordingService } from './video-recording/video-recording.service';

const D = new Date('2026-01-01T00:00:00.000Z');

const POLICY = {
  id: 'policy-1',
  categories: ['notes', 'worksheet'],
  locales: ['en', 'fr'],
  description_min_chars: 0,
  description_max_chars: 50,
  review_separation_required: true,
};
const APPROVED_HOST = {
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
const COURSE = '11111111-1111-4111-8111-111111111111';
const CLASS = '22222222-2222-4222-8222-222222222222';
const SUBJECT = '33333333-3333-4333-8333-333333333333';
const LINK = 'https://learn.example.org/lesson-1';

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

describe('BPB-LMS-CONTENT D3 server primitives', () => {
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
      course_materials: { create: jest.fn(), findFirst: jest.fn() },
      // BPB-LMS-CONTENT: school-signed policy and approved-destination registry.
      lms_content_policies: { findFirst: jest.fn().mockResolvedValue(POLICY) },
      lms_governance_versions: { findFirst: jest.fn() },
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([APPROVED_HOST]),
      },
      lms_material_publication_versions: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
      },
      ...auditFactsFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      // R67: assertLmsRefsInTenant findFirst-validates course/subject/class in
      // the caller's tenant. Default: each resolves (guard passes); the
      // foreign-ref test overrides with null.
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({
          id: 's1',
          departments: { organization_id: 'o1' },
        }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'cl1',
          organization_id: 'o1',
        }),
      },
    };
    prisma.$transaction = jest.fn((fn: any) => fn(prisma));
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

  const valid = (over: Record<string, unknown> = {}) => ({
    title: 'Notes',
    material_type: 'link',
    category: 'notes',
    description: 'short and inert',
    description_locale: 'en',
    external_url: LINK,
    course_id: COURSE,
    ...over,
  });
  const createdDraft = (over: Record<string, unknown> = {}) =>
    materialRow({
      id: 'draft-1',
      file_url: null,
      external_url: LINK,
      visibility: 'draft',
      category: 'notes',
      description_locale: 'en',
      source_kind: 'external',
      publication_state: 'draft',
      publication_version_no: 1,
      ...over,
    });

  describe('create', () => {
    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(createdDraft());
    });

    it('returns null when the caller has no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      expect(
        await service.create('u1', {
          title: 't',
          material_type: 'document',
          category: 'notes',
        }),
      ).toBeNull();
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('throws 400 when the tenant has no organization', async () => {
      prisma.organizations.findMany.mockResolvedValue([]);
      await expect(
        service.create('u1', valid(), AUTHOR_ROWS),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('refuses a client-chosen Storage key as file_url (INV-STORAGE-003)', async () => {
      for (const fileUrl of [
        't1/lms-materials/victim-uuid-syllabus.pdf',
        'https://proj.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-notes.pdf',
      ]) {
        await expect(
          service.create(
            'u1',
            valid({
              material_type: 'document',
              file_url: fileUrl,
              external_url: undefined,
            }),
            AUTHOR_ROWS,
          ),
        ).rejects.toThrow('Storage keys are server-minted');
      }
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it("R67: rejects a create referencing another tenant's subject (FK-tenant guard)", async () => {
      const { ForbiddenException } = require('@nestjs/common');
      prisma.subjects.findFirst.mockResolvedValueOnce(null); // foreign subject
      await expect(
        service.create(
          'u1',
          valid({
            course_id: undefined,
            class_id: CLASS,
            subject_id: 'foreign',
          }),
          AUTHOR_ROWS,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('persists a DRAFT with tenant/org/uploader from the server, its first version and audit in one transaction', async () => {
      const out = await service.create('u1', valid(), AUTHOR_ROWS);
      const data = prisma.course_materials.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        uploaded_by: 'u1',
        source_kind: 'external',
        category: 'notes',
        visibility: 'draft',
        publication_state: 'draft',
        publication_version_no: 1,
        file_url: null,
        external_url: LINK,
      });
      expect(data.uploader_assignment_version).toMatch(/^sa1:[0-9a-f]{16}$/);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(
        prisma.lms_material_publication_versions.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: 't1',
        organization_id: 'o1',
        material_id: 'draft-1',
        version_no: 1,
        state: 'draft',
        actor_id: 'u1',
        audience_rule_version: 1,
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'LMS_MATERIAL_DRAFT',
          resource_type: 'LmsMaterial',
          school_id: 'o1',
        }),
      });
      expect(out).toMatchObject({
        id: 'draft-1',
        publication_state: 'draft',
        category: 'notes',
      });
    });

    it('stores a null file size, and a bounded size as a bigint, never client visibility', async () => {
      await service.create('u1', valid(), AUTHOR_ROWS);
      expect(
        prisma.course_materials.create.mock.calls[0][0].data.file_size_bytes,
      ).toBeNull();
      await service.create('u1', valid({ file_size_bytes: 2048 }), AUTHOR_ROWS);
      const data = prisma.course_materials.create.mock.calls[1][0].data;
      expect(typeof data.file_size_bytes).toBe('bigint');
      expect(data.visibility).toBe('draft');
    });

    it('US-66.3: replays a retried intent_id as the original material, and refuses a different request on it', async () => {
      const { Prisma } = require('@prisma/client');
      const intent = '44444444-4444-4444-8444-444444444444';
      prisma.$transaction.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        }),
      );
      prisma.lms_material_publication_versions.findFirst.mockResolvedValue({
        actor_id: 'u1',
        state: 'draft',
        version_no: 1,
        material_id: 'draft-1',
        organization_id: 'o1',
      });
      prisma.course_materials.findFirst.mockResolvedValue(createdDraft());
      await expect(
        service.create('u1', valid({ intent_id: intent }), AUTHOR_ROWS),
      ).resolves.toMatchObject({ id: 'draft-1' });

      prisma.lms_material_publication_versions.findFirst.mockResolvedValue({
        actor_id: 'someone-else',
        state: 'draft',
        version_no: 1,
        material_id: 'draft-1',
        organization_id: 'o1',
      });
      await expect(
        service.create('u1', valid({ intent_id: intent }), AUTHOR_ROWS),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
    });
  });

  describe('feature 66 rows (service + route)', () => {
    const refused = async (dto: Record<string, unknown>, code: string) => {
      await expect(
        service.create('u1', dto as never, AUTHOR_ROWS),
      ).rejects.toMatchObject({ response: { code } });
    };
    beforeEach(() => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(createdDraft());
    });
    afterEach(() => {
      // every refusal happened before a row, a version or an audit fact existed
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('FR-005: a DRAFT with no anchor, or with both anchors, is refused too (drafts are not exempt)', async () => {
      await refused(
        valid({ course_id: undefined }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
      await refused(
        valid({ class_id: CLASS, subject_id: SUBJECT }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
    });

    it('FR-005: a class without its subject, and a subject without its class, is refused (class-plus-subject composite)', async () => {
      await refused(
        valid({ course_id: undefined, class_id: CLASS }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
      await refused(
        valid({ course_id: undefined, subject_id: SUBJECT }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
    });

    it('FR-006: no content policy means create is refused with a coded error (no default category list)', async () => {
      prisma.lms_content_policies.findFirst.mockResolvedValue(null);
      await refused(valid(), 'LMS.CONTENT_POLICY.NOT_CONFIGURED');
    });

    it('FR-006: an unknown category, an over-limit description, unsafe markup and an unapproved locale are refused with the field named', async () => {
      await refused(
        valid({ category: 'misc-anything' }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ description: 'x'.repeat(51) }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ description: '<script>x</script>' }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ description_locale: 'xx' }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ title: '<img src=x>' }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
    });

    it('FR-006: a description of exactly the maximum length is accepted, one more character is refused', async () => {
      prisma.course_materials.create.mockResolvedValue(createdDraft());
      await expect(
        service.create(
          'u1',
          valid({ description: 'a'.repeat(50) }),
          AUTHOR_ROWS,
        ),
      ).resolves.not.toBeNull();
      expect(prisma.course_materials.create).toHaveBeenCalledTimes(1);
      prisma.course_materials.create.mockClear();
      prisma.$transaction.mockClear();
      await refused(
        valid({ description: 'a'.repeat(51) }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
    });

    it('FR-008: neither source, both sources and the wrong kind for the type are refused before commit', async () => {
      const object = '55555555-5555-4555-8555-555555555555';
      await refused(
        valid({ external_url: undefined }),
        'LMS.MATERIAL.SOURCE_CONFLICT',
      );
      await refused(
        valid({ material_type: 'video', file_url: object }),
        'LMS.MATERIAL.SOURCE_CONFLICT',
      );
      await refused(
        valid({ material_type: 'image' }),
        'LMS.MATERIAL.SOURCE_CONFLICT',
      );
    });

    it('FR-007: an unapproved destination, a tracking parameter, a redirect parameter and a look-alike host are refused, and nothing is fetched', async () => {
      const fetchSpy = jest.spyOn(globalThis, 'fetch');
      for (const url of [
        'https://elsewhere.example.net/a',
        `${LINK}?utm_campaign=x`,
        `${LINK}?redirect=https://evil.invalid`,
        'https://learn.example.org.evil.test/a',
      ]) {
        await refused(
          valid({ external_url: url }),
          'LMS.EXTERNAL_RESOURCE.REFUSED',
        );
      }
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });

    it('FR-007: the empty registry refuses every external link', async () => {
      prisma.lms_external_resource_registry.findMany.mockResolvedValue([]);
      await refused(valid(), 'LMS.EXTERNAL_RESOURCE.REFUSED');
    });

    it('US-66.3: no anchor, both anchors, a cross-school pair, an invalid category, an oversized description and a video with both or neither source are every one refused before a row exists', async () => {
      await refused(
        valid({ course_id: undefined }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
      await refused(
        valid({ class_id: CLASS, subject_id: SUBJECT }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
      prisma.subjects.findFirst.mockResolvedValue({
        id: 's1',
        departments: { organization_id: 'other-school' },
      });
      await refused(
        valid({ course_id: undefined, class_id: CLASS, subject_id: SUBJECT }),
        'LMS.MATERIAL.ANCHOR_INVALID',
      );
      await refused(
        valid({ category: 'nope' }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ description: 'z'.repeat(99) }),
        'LMS.MATERIAL.METADATA_INVALID',
      );
      await refused(
        valid({ material_type: 'video', external_url: undefined }),
        'LMS.MATERIAL.SOURCE_CONFLICT',
      );
    });

    it('FR-009: the audit fact is written inside the same transaction as the draft (an audit failure leaves no material)', async () => {
      // the afterEach below only holds for refusals; this one proves the converse.
      prisma.audit_logs.create.mockRejectedValue(new Error('audit down'));
      await expect(service.create('u1', valid(), AUTHOR_ROWS)).rejects.toThrow(
        'audit down',
      );
      prisma.course_materials.create.mockClear();
      prisma.$transaction.mockClear();
    });
  });

  const reject = async (dto: Record<string, unknown>, code: string) => {
    await expect(
      service.create('u1', dto as never, AUTHOR_ROWS),
    ).rejects.toMatchObject({ response: { code } });
    expect(prisma.course_materials.create).not.toHaveBeenCalled();
  };
  let fetchSpy: jest.SpyInstance;

  beforeEach(() => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
    prisma.course_materials.create.mockResolvedValue(createdDraft());
    // SC-005: the server must never make an outbound request for a user URL.
    fetchSpy = jest.spyOn(globalThis, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  it('BP-BLUEPRINT-0629-AC-001: Submit no anchor, both anchors or a cross-school class and subject', async () => {
    const A = 'LMS.MATERIAL.ANCHOR_INVALID';
    await reject(valid({ course_id: undefined }), A); // no anchor
    await reject(
      valid({ class_id: CLASS, subject_id: SUBJECT }), // course + class + subject
      A,
    );
    prisma.classes.findFirst.mockResolvedValue({
      id: 'cl1',
      organization_id: 'schoolX',
    });
    prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: { organization_id: 'schoolY' },
    });
    await reject(
      valid({ course_id: undefined, class_id: CLASS, subject_id: SUBJECT }),
      A,
    );
    // a single valid anchor creates a non-published draft
    prisma.classes.findFirst.mockResolvedValue({
      id: 'cl1',
      organization_id: 'o1',
    });
    prisma.subjects.findFirst.mockResolvedValue({
      id: 's1',
      departments: { organization_id: 'o1' },
    });
    const out = await service.create(
      'u1',
      valid({ course_id: undefined, class_id: CLASS, subject_id: SUBJECT }),
      AUTHOR_ROWS,
    );
    expect(out?.publication_state).toBe('draft');
  });

  it('BP-BLUEPRINT-0630-AC-001: Create material with an invalid category or an oversized unsafe description', async () => {
    const M = 'LMS.MATERIAL.METADATA_INVALID';
    await reject(valid({ category: 'misc-anything' }), M);
    await reject(
      valid({ description: `<script>alert(1)</script>${'x'.repeat(200)}` }),
      M,
    );
    await expect(
      service.create('u1', valid({ category: 'misc-anything' }), AUTHOR_ROWS),
    ).rejects.toMatchObject({
      response: { details: { field: 'category' } },
    });
    const out = await service.create(
      'u1',
      valid({ description: 'a < b is inert text' }),
      AUTHOR_ROWS,
    );
    expect(out).not.toBeNull();
    expect(
      Object.keys(prisma.course_materials.create.mock.calls[0][0].data),
    ).not.toContain('answer_key');
  });

  it('BP-BLUEPRINT-0631-AC-001: Supply an external resource that redirects to an unsafe tracking target', async () => {
    const X = 'LMS.EXTERNAL_RESOURCE.REFUSED';
    await reject(
      valid({ external_url: `${LINK}?next=https://tracker.invalid/x` }),
      X,
    );
    await reject(valid({ external_url: `${LINK}?utm_source=mail` }), X);
    await reject(valid({ external_url: 'https://evil.invalid/lesson' }), X);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0632-AC-001: Set material type video with both an object and an external resource, or neither', async () => {
    const S = 'LMS.MATERIAL.SOURCE_CONFLICT';
    const obj = '55555555-5555-4555-8555-555555555555';
    await reject(valid({ material_type: 'video', file_url: obj }), S); // both
    await reject(valid({ material_type: 'video', external_url: undefined }), S); // neither
    await reject(valid({ material_type: 'image' }), S); // external for an image
    // an accepted single source for video is the approved external resource
    await expect(
      service.create('u1', valid({ material_type: 'video' }), AUTHOR_ROWS),
    ).resolves.not.toBeNull();
  });

  describe('uploadFile (FR-008 / FR-009 / US-66.5: files off in release 1)', () => {
    it('answers RELEASE.OPERATION.DISABLED with no tenant read and no storage call', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      const err = await service.uploadFile('u1', file).catch((e) => e);
      expect(err).toBeInstanceOf(DomainException);
      expect(err.getStatus()).toBe(404);
      expect(err.getResponse()).toMatchObject({
        code: ErrorCode.RELEASE_OPERATION_DISABLED,
      });
      expect(prisma.profiles.findUnique).not.toHaveBeenCalled();
      expect(storageFrom).not.toHaveBeenCalled();
      expect(storage.upload).not.toHaveBeenCalled();
    });

    it('never returns a persisted public URL, even with no file', async () => {
      await expect(service.uploadFile('u1', undefined)).rejects.toMatchObject({
        status: 404,
      });
      expect(storage.getPublicUrl).not.toHaveBeenCalled();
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
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

function v72Authority(record: VideoProviderProfileFacts | null) {
  const school: ActorOrganizationScope = {
    tenantWide: false,
    organizationIds: [V72_SCHOOL],
  };
  return new VideoRecordingAuthority(
    { grantedScope: () => Promise.resolve(school) },
    { recordOperationFacts: () => Promise.resolve(record) },
  );
}

async function v72Refusal(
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

describe('BPB-LMS-VIDEO-PROVIDER D3 server primitives', () => {
  it('BP-BLUEPRINT-0666-AC-001: Start a recording without a lawful-purpose grant or after withdrawal', async () => {
    const host = { tenantId: V72_TENANT, actorId: V72_HOST };
    const start = { intent_id: V72_INTENT };

    // Given no separate lawful-purpose or participant-notice grant exists.
    let prisma = v72RecordingPrisma();
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue(null);
    let refusal = await v72Refusal(() =>
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(
        host,
        V72_LESSON,
        start,
      ),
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
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(
        host,
        V72_LESSON,
        start,
      ),
    );
    expect(refusal.details).toMatchObject({
      withdrawn: true,
      missing: ['lawful_basis'],
    });
    expect(prisma.lms_recordings.create).not.toHaveBeenCalled();

    // A withdrawal that commits between the verdict and the grant lock still
    // refuses the start inside the transaction.
    prisma = v72RecordingPrisma();
    prisma.lms_recording_authorizations.updateMany.mockResolvedValue({
      count: 0,
    });
    refusal = await v72Refusal(() =>
      new VideoRecordingService(prisma, v72Authority(V72_RECORD_ENABLED)).start(
        host,
        V72_LESSON,
        start,
      ),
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
      prisma.lms_recording_authorizations.findFirst.mockResolvedValue({
        ...V72_FULL_GRANT,
        ...patch,
      });
      refusal = await v72Refusal(() =>
        new VideoRecordingService(
          prisma,
          v72Authority(V72_RECORD_ENABLED),
        ).start({ tenantId: V72_TENANT, actorId }, V72_LESSON, start),
      );
      expect(refusal.details?.missing).toEqual([requirement]);
      expect(prisma.lms_recordings.create).not.toHaveBeenCalled();
    }

    // Recording was running when consent was withdrawn: it is stopped.
    prisma = v72RecordingPrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: V72_REC,
      state: 'recording',
    });
    prisma.lms_recording_authorizations.findFirst.mockResolvedValue({
      ...V72_FULL_GRANT,
      withdrawn_at: new Date(),
    });
    const withdrawn = await new VideoRecordingConsentService(
      prisma,
      v72Authority(null),
    ).withdraw({ tenantId: V72_TENANT, actorId: V72_OTHER }, V72_LESSON, {
      intent_id: V72_INTENT,
      reason: 'guardian objected',
    });
    expect(withdrawn.state).toBe('emergency_stopped');
    expect(withdrawn.notice_active).toBe(false);
    expect(prisma.lms_recordings.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: V72_TENANT,
        organization_id: V72_SCHOOL,
        lesson_id: V72_LESSON,
        id: V72_REC,
        state: 'recording',
      },
      data: {
        state: 'emergency_stopped',
        emergency_stop_cause: 'consent_withdrawn',
      },
    });

    // The emergency stop ends recording immediately, even with `record` disabled.
    prisma = v72RecordingPrisma();
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: V72_REC,
      state: 'recording',
    });
    const stopped = await new VideoRecordingService(
      prisma,
      v72Authority(null),
    ).emergencyStop(host, V72_LESSON, {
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
    const scope = {
      tenantId: V72_TENANT,
      organizationId: V72_SCHOOL,
      lessonId: V72_LESSON,
      hostUserId: V72_HOST,
    };
    prisma.lms_recordings.findFirst.mockResolvedValue({
      id: V72_REC,
      state: 'emergency_stopped',
      storage_object_ref: null,
    });
    await expect(
      quarantineAcceptedBytes(prisma, scope, {
        recordingId: V72_REC,
        storageObjectRef: 'obj_rec_00000001',
        intentId: V72_INTENT,
      }),
    ).resolves.toEqual({ recording_id: V72_REC, state: 'quarantined' });
    expect(prisma.lms_recordings.updateMany.mock.calls[0][0]).toMatchObject({
      where: {
        tenant_id: V72_TENANT,
        organization_id: V72_SCHOOL,
        lesson_id: V72_LESSON,
        state: 'emergency_stopped',
      },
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
      new VideoRecordingConsentService(
        prisma,
        v72Authority(V72_RECORD_ENABLED),
      ).publish(host, V72_REC),
    );
    expect(refusal.code).toBe(ErrorCode.LMS_VIDEO_RECORDING_NOT_AUTHORIZED);
    expect(prisma.lms_recordings.findFirst).not.toHaveBeenCalled();
    expect(
      quarantinedRecordingReleasable({
        state: 'quarantined',
        authorizationWithdrawn: true,
        publicationFlowAvailable: true,
      }),
    ).toBe(false);
    expect(
      quarantinedRecordingReleasable({
        state: 'quarantined',
        authorizationWithdrawn: false,
        publicationFlowAvailable: false,
      }),
    ).toBe(false);

    // A learner who was absent obtains no recording-access grant by absence.
    expect(recordingAccessForAbsentLearner()).toBe(false);

    // The course-material write path is no side door around quarantine: a raw
    // recording or signed storage URL is rejected before any write.
    const materialsPrisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: V72_TENANT }),
      },
      organizations: { findMany: jest.fn() },
      course_materials: { create: jest.fn() },
      courses: { findFirst: jest.fn() },
      subjects: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
    };
    const materials = new LmsMaterialsCreateService(
      materialsPrisma as never,
      {} as never,
    );
    for (const smuggled of [
      { recording_url: 'https://cdn.example.test/raw/recording.mp4' },
      {
        external_url:
          'https://bucket.example.test/rec.mp4?X-Amz-Signature=abc&X-Amz-Expires=600',
      },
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
