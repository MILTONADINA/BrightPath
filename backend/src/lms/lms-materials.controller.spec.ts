import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { LmsMaterialsController } from './lms-materials.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('LmsMaterialsController', () => {
  let controller: LmsMaterialsController;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsController],
      providers: [
        {
          provide: PrismaService,
          useValue: {
            course_materials: {
              findFirst: jest.fn(),
              deleteMany: jest.fn(),
              update: jest.fn(),
            },
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LmsMaterialsController>(LmsMaterialsController);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== DELETE /lms/materials/:id ==========
  describe('deleteMaterial', () => {
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

    it('deletes a tenant-owned material', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
      });
      prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

      const result = await controller.deleteMaterial('m1', req);

      expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: 't1' },
      });
      expect(prisma.course_materials.deleteMany).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 'm1', deleted: true });
    });

    it('throws 404 when the material is not in the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(controller.deleteMaterial('m1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.course_materials.deleteMany).not.toHaveBeenCalled();
    });

    it('scopes to empty tenant when user is absent (no cross-tenant leak)', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(
        controller.deleteMaterial('m1', {} as any),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: '' },
      });
    });
  });

  // ========== DELETE /lms/materials/:id/file ==========
  describe('deleteMaterialFile', () => {
    const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

    it('clears file_url for a tenant-owned material', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        file_url: 'http://x/file.pdf',
      });
      prisma.course_materials.update.mockResolvedValue({});

      const result = await controller.deleteMaterialFile('m1', req);

      expect(prisma.course_materials.update).toHaveBeenCalledWith({
        where: { id: 'm1' },
        data: expect.objectContaining({ file_url: null }),
      });
      expect(result).toEqual({ id: 'm1', file_url: null });
    });

    it('throws 404 when material is not in caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(
        controller.deleteMaterialFile('m1', req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.course_materials.update).not.toHaveBeenCalled();
    });
  });
});
