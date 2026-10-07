import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { PrismaService } from '../prisma/prisma.service';
import { FilesScanService } from '../files/files-scan.service';
import { FileIngestState } from '../files/file-ingest-state';

const D = new Date('2026-01-01T00:00:00.000Z');
const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
const CANONICAL = 't1/document/2026/0f0e.pdf';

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
    file_url: CANONICAL,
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

function usableUpload(over: Record<string, unknown> = {}) {
  return {
    id: FILE_ID,
    tenant_id: 't1',
    path: CANONICAL,
    file_name: 'notes.pdf',
    mime_type: 'application/pdf',
    size_bytes: BigInt(2048),
    object_etag: '"e"',
    ingest_state: FileIngestState.USABLE,
    scan_attempts: 1,
    scan_started_at: null,
    ...over,
  };
}

describe('LmsMaterialsCreateService', () => {
  let service: LmsMaterialsCreateService;
  let prisma: any;
  let scan: { reconcileFile: jest.Mock };
  const AUTHOR_ROWS = [{ role: 'teacher', organization_id: null }];

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      organizations: { findMany: jest.fn().mockResolvedValue([{ id: 'o1' }]) },
      course_materials: { create: jest.fn(), findFirst: jest.fn() },
      // R67: assertLmsRefsInTenant findFirst-validates course/subject/class in
      // the caller's tenant. Default: each resolves (guard passes); the
      // foreign-ref test overrides with null.
      courses: { findFirst: jest.fn().mockResolvedValue({ id: 'c1' }) },
      subjects: { findFirst: jest.fn().mockResolvedValue({ id: 's1' }) },
      classes: { findFirst: jest.fn().mockResolvedValue({ id: 'cl1' }) },
      // INV-STORAGE-006: the caller's canonical upload; first findFirst is the
      // replay probe (no binding yet), the second the usable lookup.
      file_records: {
        findFirst: jest
          .fn()
          .mockResolvedValueOnce(null)
          .mockResolvedValue(usableUpload()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    prisma.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(prisma));
    scan = { reconcileFile: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LmsMaterialsCreateService,
        { provide: PrismaService, useValue: prisma },
        { provide: FilesScanService, useValue: scan },
      ],
    }).compile();
    service = module.get(LmsMaterialsCreateService);
  });

  afterEach(() => jest.clearAllMocks());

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

    it('persists with tenant/org/uploaded_by from server, binds the usable upload and never returns its key', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(materialRow());
      const out = await service.create(
        'u1',
        {
          title: 'Notes',
          description: 'desc',
          material_type: 'document',
          file_id: FILE_ID,
          course_id: 'c1',
          visibility: 'students_only',
          duration_seconds: 60,
          display_order: 3,
        },
        AUTHOR_ROWS,
      );
      const data = prisma.course_materials.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('t1');
      expect(data.organization_id).toBe('o1');
      expect(data.uploaded_by).toBe('u1');
      // The stored key and size come from the canonical record, not the body.
      expect(data.file_url).toBe(CANONICAL);
      expect(data.file_size_bytes).toBe(BigInt(2048));
      expect(prisma.file_records.findFirst).toHaveBeenLastCalledWith(
        expect.objectContaining({
          where: {
            id: FILE_ID,
            tenant_id: 't1',
            uploaded_by: 'u1',
            category: 'document',
            deleted_at: null,
          },
        }),
      );
      expect(prisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { entity_type: 'course_material', entity_id: 'm1' },
        }),
      );
      expect(out).toMatchObject({
        id: 'm1',
        file_url: null,
        has_file: true,
        file_size_bytes: 2048,
        created_at: D.toISOString(),
        visibility: 'students_only',
      });
      expect(JSON.stringify(out)).not.toContain(CANONICAL);
    });

    it('replays a create whose response was lost onto the material the upload is bound to', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.file_records.findFirst.mockReset();
      prisma.file_records.findFirst.mockResolvedValue({
        entity_id: 'm-existing',
      });
      prisma.course_materials.findFirst.mockResolvedValue(
        materialRow({ id: 'm-existing' }),
      );
      const out = await service.create(
        'u1',
        {
          title: 'Notes',
          material_type: 'document',
          file_id: FILE_ID,
          course_id: 'c1',
        },
        AUTHOR_ROWS,
      );
      expect(out?.id).toBe('m-existing');
      expect(prisma.course_materials.findFirst).toHaveBeenCalledWith({
        where: { id: 'm-existing', tenant_id: 't1', uploaded_by: 'u1' },
      });
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
      expect(prisma.file_records.updateMany).not.toHaveBeenCalled();
    });

    it.each([
      [
        'an upload still being inspected',
        {
          ingest_state: FileIngestState.SCAN_PENDING,
          scan_started_at: new Date(),
        },
        'FILE.NOT_READY',
      ],
      [
        'a rejected upload',
        { ingest_state: FileIngestState.REJECTED },
        'FILE.REJECTED',
      ],
    ])('never creates a material for %s', async (_label, over, code) => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.file_records.findFirst.mockReset();
      prisma.file_records.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValue(usableUpload(over));
      await expect(
        service.create(
          'u1',
          {
            title: 'n',
            material_type: 'document',
            file_id: FILE_ID,
            course_id: 'c1',
          },
          AUTHOR_ROWS,
        ),
      ).rejects.toMatchObject({ code });
      expect(prisma.course_materials.create).not.toHaveBeenCalled();
    });

    it('surfaces a bind conflict so the create transaction rolls back', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.course_materials.create.mockResolvedValue(materialRow());
      prisma.file_records.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.create(
          'u1',
          {
            title: 'n',
            material_type: 'document',
            file_id: FILE_ID,
            course_id: 'c1',
          },
          AUTHOR_ROWS,
        ),
      ).rejects.toMatchObject({ code: 'FILE.ALREADY_ATTACHED' });
      expect(prisma.$transaction).toHaveBeenCalledTimes(1);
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
});
