import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { MaterialDownloadQueryDto } from './dto/material-download-query.dto';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import { LmsContentConfigController } from './lms-content-config.controller';
import { LmsContentConfigService } from './lms-content-config.service';
import { ForbiddenException } from '@nestjs/common';

describe('LmsMaterialsWriteController', () => {
  let controller: LmsMaterialsWriteController;
  let prisma: any;
  let storage: any;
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
          provide: FilesStorageService,
          useValue: { getSignedDownloadUrl: jest.fn() },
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
    storage = module.get(FilesStorageService);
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

  // ========== GET /lms/materials/:id/download ==========
  describe('getDownloadUrl', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('signs the stored file_url and returns the url', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        file_url: 't1/materials/notes.pdf',
      });
      storage.getSignedDownloadUrl.mockResolvedValue(
        'https://signed/notes.pdf',
      );

      const result = await controller.getDownloadUrl('m1', req);

      expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(
        't1/materials/notes.pdf',
        'Notes',
        'document',
      );
      expect(result).toEqual({ url: 'https://signed/notes.pdf' });
    });

    it('never signs a client-chosen path when file_url is empty', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        file_url: null,
      });
      storage.getSignedDownloadUrl.mockResolvedValue('https://signed/x.pdf');

      await expect(
        controller.getDownloadUrl('m1', req, {} as MaterialDownloadQueryDto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('rejects a client filePath query with 400 before any lookup', async () => {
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
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('rejects a path that escapes the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        file_url: 't2/secret.pdf',
      });

      await expect(controller.getDownloadUrl('m1', req)).rejects.toBeTruthy();
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('throws 404 when the material has no stored file', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        file_url: null,
      });
      await expect(controller.getDownloadUrl('m1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws 404 when signing yields no url', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        title: 'Notes',
        file_url: 't1/materials/notes.pdf',
      });
      storage.getSignedDownloadUrl.mockResolvedValue(undefined);
      await expect(controller.getDownloadUrl('m1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('throws 404 for a material outside the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(controller.getDownloadUrl('m1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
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
      prisma,
      {} as never,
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
