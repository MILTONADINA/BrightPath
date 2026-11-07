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
import { ForbiddenException } from '@nestjs/common';

describe('LmsMaterialsWriteController', () => {
  let controller: LmsMaterialsWriteController;
  let prisma: any;
  let storage: any;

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
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(LmsMaterialsWriteController);
    prisma = module.get(PrismaService);
    storage = module.get(FilesStorageService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== PATCH /lms/materials/:id ==========
  describe('setPublishStatus', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('maps isPublished=true → visibility students_only', async () => {
      prisma.course_materials.findFirst
        .mockResolvedValueOnce({
          uploaded_by: 'u1',
          id: 'm1',
          tenant_id: 't1',
          organization_id: 'o1',
        })
        .mockResolvedValueOnce({ id: 'm1', visibility: 'students_only' });
      prisma.course_materials.updateMany.mockResolvedValue({ count: 1 });

      const result = await controller.setPublishStatus(
        'm1',
        { isPublished: true },
        req,
      );

      expect(prisma.course_materials.updateMany).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: 't1', organization_id: 'o1' },
        data: expect.objectContaining({ visibility: 'students_only' }),
      });
      expect(result).toEqual({ id: 'm1', visibility: 'students_only' });
    });

    it('maps isPublished=false → visibility draft', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
      });
      prisma.course_materials.updateMany.mockResolvedValue({ count: 1 });

      await controller.setPublishStatus('m1', { isPublished: false }, req);

      expect(prisma.course_materials.updateMany).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: 't1', organization_id: 'o1' },
        data: expect.objectContaining({ visibility: 'draft' }),
      });
    });

    it('throws 404 for a material outside the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(
        controller.setPublishStatus('m1', { isPublished: true }, req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    });

    it('rejects with 403 and touches nothing when the user is absent', async () => {
      await expect(async () =>
        controller.setPublishStatus('m1', { isPublished: true }, {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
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
