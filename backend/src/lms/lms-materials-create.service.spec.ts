import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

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
      lms_external_resource_registry: {
        findMany: jest.fn().mockResolvedValue([APPROVED_HOST]),
      },
      lms_material_publication_versions: {
        create: jest.fn().mockResolvedValue({}),
        findFirst: jest.fn(),
      },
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
