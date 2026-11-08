import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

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
