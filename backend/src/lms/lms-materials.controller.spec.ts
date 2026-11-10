import { Test, TestingModule } from '@nestjs/testing';
import {
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { LmsMaterialsController } from './lms-materials.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { ForbiddenException } from '@nestjs/common';

const TENANT = '11111111-1111-1111-1111-111111111111';
const KEY = `${TENANT}/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-abc-notes.pdf`;
const PUBLIC_URL = `https://proj.supabase.co/storage/v1/object/public/uploads/${KEY}`;

describe('LmsMaterialsController', () => {
  let controller: LmsMaterialsController;
  let prisma: any;
  let storageRemove: jest.Mock;
  let storageFrom: jest.Mock;

  beforeEach(async () => {
    storageRemove = jest.fn().mockResolvedValue({ error: null });
    storageFrom = jest.fn().mockReturnValue({ remove: storageRemove });
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsController],
      providers: [
        {
          provide: PrismaService,
          useValue: (() => {
            const client: any = {
              course_materials: {
                findFirst: jest.fn(),
                deleteMany: jest.fn(),
                updateMany: jest.fn(),
              },
              // FR-009: ever-published history is looked up before any delete.
              lms_material_publication_versions: {
                findFirst: jest.fn().mockResolvedValue(null),
              },
              audit_logs: { create: jest.fn().mockResolvedValue({}) },
            };
            client.$transaction = jest.fn((fn: any) => fn(client));
            return client;
          })(),
        },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ storage: { from: storageFrom } }) },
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

    controller = module.get<LmsMaterialsController>(LmsMaterialsController);
    prisma = module.get(PrismaService);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  // ========== DELETE /lms/materials/:id ==========
  describe('deleteMaterial', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('deletes a tenant-owned material', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        publication_state: 'draft',
      });
      prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

      const result = await controller.deleteMaterial('m1', req);

      expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
        where: { id: 'm1', tenant_id: 't1' },
      });
      expect(prisma.course_materials.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 'm1',
          tenant_id: 't1',
          organization_id: 'o1',
          publication_state: 'draft',
        },
      });
      expect(result).toEqual({ id: 'm1', deleted: true });
    });

    it('FR-009: a published material is never hard-deleted (history retained, 409)', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        publication_state: 'withdrawn',
        file_url: null,
      });
      prisma.lms_material_publication_versions.findFirst.mockResolvedValue({
        id: 'v1',
      });
      await expect(controller.deleteMaterial('m1', req)).rejects.toMatchObject({
        response: { code: 'LMS.MATERIAL.HISTORY_RETAINED' },
      });
      expect(prisma.course_materials.deleteMany).not.toHaveBeenCalled();
      expect(storageRemove).not.toHaveBeenCalled();
    });

    it('FR-009: discarding a never-published draft writes its audit fact in the same transaction', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        publication_state: 'draft',
      });
      prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
      await controller.deleteMaterial('m1', req);
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
      expect(prisma.audit_logs.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'LMS_MATERIAL_DISCARDED',
          tenant_id: 't1',
          school_id: 'o1',
        }),
      });
    });

    it('throws 404 when the material is not in the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(controller.deleteMaterial('m1', req)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.course_materials.deleteMany).not.toHaveBeenCalled();
    });

    it('rejects with 403 and touches nothing when the user is absent', async () => {
      await expect(async () =>
        controller.deleteMaterial('m1', {} as any),
      ).rejects.toThrow(ForbiddenException);
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
      expect(prisma.course_materials.deleteMany).not.toHaveBeenCalled();
    });

    // ---- F0619 twin: the row went away, the public bytes did not ----
    describe('storage-object purge', () => {
      const tReq: any = {
        user: { sub: 'u1', tenant_id: TENANT },
        authorizedRoleRows: [
          { role: 'teacher', organization_id: 'organization-1' },
        ],
      };

      function material(file_url: string | null) {
        return {
          uploaded_by: 'u1',
          id: 'm1',
          tenant_id: TENANT,
          organization_id: 'organization-1',
          publication_state: 'draft',
          file_url,
        };
      }

      it('REGRESSION: removes the public object BEFORE dropping the row', async () => {
        prisma.course_materials.findFirst.mockResolvedValue(
          material(PUBLIC_URL),
        );
        prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

        await controller.deleteMaterial('m1', tReq);

        expect(storageFrom).toHaveBeenCalledWith('uploads');
        expect(storageRemove).toHaveBeenCalledWith([KEY]);
        // bytes-then-row: a row deleted first orphans the object forever.
        expect(storageRemove.mock.invocationCallOrder[0]).toBeLessThan(
          prisma.course_materials.deleteMany.mock.invocationCallOrder[0],
        );
      });

      it('also purges when file_url holds a bare storage key', async () => {
        prisma.course_materials.findFirst.mockResolvedValue(material(KEY));
        prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
        await controller.deleteMaterial('m1', tReq);
        expect(storageRemove).toHaveBeenCalledWith([KEY]);
      });

      it('KEEPS the row when the purge fails (visible, retryable)', async () => {
        storageRemove.mockResolvedValue({ error: { message: 'boom' } });
        prisma.course_materials.findFirst.mockResolvedValue(
          material(PUBLIC_URL),
        );
        await expect(
          controller.deleteMaterial('m1', tReq),
        ).rejects.toBeInstanceOf(InternalServerErrorException);
        expect(prisma.course_materials.deleteMany).not.toHaveBeenCalled();
      });

      it("never removes another tenant's object; row is deleted with no storage call", async () => {
        prisma.course_materials.findFirst.mockResolvedValue(
          material(
            'https://proj.supabase.co/storage/v1/object/public/uploads/22222222-2222-2222-2222-222222222222/lms-materials/x.pdf',
          ),
        );
        prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
        await expect(controller.deleteMaterial('m1', tReq)).resolves.toEqual({
          id: 'm1',
          deleted: true,
        });
        expect(storageRemove).not.toHaveBeenCalled();
        expect(prisma.course_materials.deleteMany).toHaveBeenCalled();
      });

      it('PRESERVATION: a link-only material still deletes without a purge', async () => {
        prisma.course_materials.findFirst.mockResolvedValue(
          material('https://youtube.com/watch?v=abc'),
        );
        prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
        const result = await controller.deleteMaterial('m1', tReq);
        expect(storageRemove).not.toHaveBeenCalled();
        expect(prisma.course_materials.deleteMany).toHaveBeenCalledWith({
          where: {
            id: 'm1',
            tenant_id: TENANT,
            organization_id: 'organization-1',
            publication_state: 'draft',
          },
        });
        expect(result).toEqual({ id: 'm1', deleted: true });
      });

      it('PRESERVATION: a material with no file at all still deletes', async () => {
        prisma.course_materials.findFirst.mockResolvedValue(material(null));
        prisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
        expect(await controller.deleteMaterial('m1', tReq)).toEqual({
          id: 'm1',
          deleted: true,
        });
        expect(storageRemove).not.toHaveBeenCalled();
      });
    });
  });

  // ========== DELETE /lms/materials/:id/file ==========
  describe('deleteMaterialFile', () => {
    const req: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };

    it('clears file_url for a tenant-owned material', async () => {
      prisma.course_materials.findFirst.mockResolvedValue({
        uploaded_by: 'u1',
        id: 'm1',
        tenant_id: 't1',
        organization_id: 'o1',
        file_url: 'http://x/file.pdf',
      });
      prisma.course_materials.updateMany.mockResolvedValue({ count: 1 });

      const result = await controller.deleteMaterialFile('m1', req);

      expect(prisma.course_materials.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'm1',
          tenant_id: 't1',
          organization_id: 'o1',
          file_url: 'http://x/file.pdf',
        },
        data: expect.objectContaining({ file_url: null }),
      });
      expect(result).toEqual({ id: 'm1', file_url: null });
    });

    it('throws 404 when material is not in caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(
        controller.deleteMaterialFile('m1', req),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    });

    describe('storage-object purge', () => {
      const tReq: any = {
        user: { sub: 'u1', tenant_id: TENANT },
        authorizedRoleRows: [
          { role: 'teacher', organization_id: 'organization-1' },
        ],
      };

      it('REGRESSION: removes the object BEFORE clearing file_url', async () => {
        prisma.course_materials.findFirst.mockResolvedValue({
          uploaded_by: 'u1',
          id: 'm1',
          tenant_id: TENANT,
          organization_id: 'organization-1',
          file_url: PUBLIC_URL,
        });
        prisma.course_materials.updateMany.mockResolvedValue({ count: 1 });

        await controller.deleteMaterialFile('m1', tReq);

        expect(storageFrom).toHaveBeenCalledWith('uploads');
        expect(storageRemove).toHaveBeenCalledWith([KEY]);
        expect(storageRemove.mock.invocationCallOrder[0]).toBeLessThan(
          prisma.course_materials.updateMany.mock.invocationCallOrder[0],
        );
      });

      it('KEEPS file_url when the purge fails (pointer is the only retry handle)', async () => {
        storageRemove.mockResolvedValue({ error: { message: 'boom' } });
        prisma.course_materials.findFirst.mockResolvedValue({
          uploaded_by: 'u1',
          id: 'm1',
          tenant_id: TENANT,
          organization_id: 'organization-1',
          file_url: PUBLIC_URL,
        });
        await expect(
          controller.deleteMaterialFile('m1', tReq),
        ).rejects.toBeInstanceOf(InternalServerErrorException);
        expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
      });
    });
  });
});
