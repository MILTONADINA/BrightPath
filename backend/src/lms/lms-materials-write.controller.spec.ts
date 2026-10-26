import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { LmsMaterialsWriteController } from './lms-materials-write.controller';
import { PrismaService } from '../prisma/prisma.service';
import { FilesStorageService } from '../files/files-storage.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';
import { requestDouble } from '../../test/support/request-double';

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
            // INV-STORAGE-006 download resolution + learner audience.
            file_records: { findMany: jest.fn().mockResolvedValue([]) },
            students: { findFirst: jest.fn() },
            student_guardians: { findMany: jest.fn().mockResolvedValue([]) },
            student_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
            student_course_enrollments: {
              findMany: jest.fn().mockResolvedValue([]),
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
      expect(result).toEqual({
        id: 'm1',
        visibility: 'students_only',
        file_url: null,
        has_file: false,
      });
    });

    it('returns a JSON-safe row when file_size_bytes is a BigInt', async () => {
      prisma.course_materials.findFirst
        .mockResolvedValueOnce({
          uploaded_by: 'u1',
          id: 'm1',
          tenant_id: 't1',
          organization_id: 'o1',
        })
        .mockResolvedValueOnce({
          id: 'm1',
          visibility: 'students_only',
          file_size_bytes: BigInt(5),
        });
      prisma.course_materials.updateMany.mockResolvedValue({ count: 1 });
      const result = await controller.setPublishStatus(
        'm1',
        { isPublished: true },
        req,
      );
      expect(() => JSON.stringify(result)).not.toThrow();
      expect(result).toMatchObject({ file_size_bytes: 5 });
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

    it('refuses incomplete caller identity without touching Prisma', async () => {
      const incomplete = [
        {} as RoleScopedRequest,
        { user: { sub: 'u1' } } as RoleScopedRequest,
        { user: { tenant_id: 't1' } } as RoleScopedRequest,
      ];
      for (const bad of incomplete) {
        const expected = bad.user?.tenant_id
          ? UnauthorizedException
          : ForbiddenException;
        await expect(
          controller.setPublishStatus('m1', { isPublished: true }, bad),
        ).rejects.toBeInstanceOf(expected);
        await expect(
          controller.getDownloadUrl('m1', bad),
        ).rejects.toBeInstanceOf(expected);
      }
      expect(prisma.course_materials.findFirst).not.toHaveBeenCalled();
      expect(prisma.course_materials.updateMany).not.toHaveBeenCalled();
    });
  });

  // ========== GET /lms/materials/:id/download ==========
  describe('getDownloadUrl (INV-STORAGE-006)', () => {
    const CANONICAL = 't1/document/2026/notes.pdf';
    const staffReq: any = {
      user: { sub: 'u1', tenant_id: 't1' },
      userRoles: ['teacher'],
      authorizedRoleRows: [{ role: 'teacher', organization_id: 'o1' }],
    };
    const material = (over: Record<string, unknown> = {}) => ({
      uploaded_by: 'u1',
      id: 'm1',
      tenant_id: 't1',
      organization_id: 'o1',
      title: 'Notes',
      external_url: null,
      file_url: CANONICAL,
      ...over,
    });
    const record = (over: Record<string, unknown> = {}) => ({
      id: 'file-1',
      path: CANONICAL,
      file_name: 'notes.pdf',
      category: 'document',
      ingest_state: 'usable',
      entity_type: 'course_material',
      entity_id: 'm1',
      uploaded_by: 'u1',
      deleted_at: null,
      ...over,
    });

    it('mints for the usable canonical record bound to this material', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(material());
      prisma.file_records.findMany.mockResolvedValue([record()]);
      storage.getSignedDownloadUrl.mockResolvedValue(
        'https://signed/notes.pdf',
      );

      const result = await controller.getDownloadUrl('m1', staffReq);

      expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(
        CANONICAL,
        'notes.pdf',
        'document',
      );
      expect(result).toEqual({ url: 'https://signed/notes.pdf' });
    });

    it('serves a record-less object of the retired lms-materials writer as legacy', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(
        material({
          file_url:
            'https://p.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/uuid-notes.pdf',
        }),
      );
      storage.getSignedDownloadUrl.mockResolvedValue('https://signed/legacy');

      await expect(controller.getDownloadUrl('m1', staffReq)).resolves.toEqual({
        url: 'https://signed/legacy',
      });
      expect(storage.getSignedDownloadUrl).toHaveBeenCalledWith(
        't1/lms-materials/uuid-notes.pdf',
        'Notes',
        'document',
      );
    });

    it.each([
      [
        'a record-less key outside the legacy shape',
        material({ file_url: 't1/documents/uuid-medical.pdf' }),
        [],
      ],
      [
        'a key whose record is bound to another material',
        material(),
        [record({ entity_id: 'm-other' })],
      ],
      [
        "a key of someone else's unbound upload",
        material(),
        [record({ entity_type: null, entity_id: null, uploaded_by: 'victim' })],
      ],
      [
        "another tenant's key",
        material({ file_url: 't2/lms-materials/uuid-x.pdf' }),
        [],
      ],
      ['a material with no stored file', material({ file_url: null }), []],
    ])('never signs %s', async (_label, row, records) => {
      prisma.course_materials.findFirst.mockResolvedValue(row);
      prisma.file_records.findMany.mockResolvedValue(records);
      await expect(
        controller.getDownloadUrl('m1', staffReq),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('no longer signs a client-supplied filePath', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(
        material({ file_url: null }),
      );
      await expect(
        (controller.getDownloadUrl as (...args: unknown[]) => Promise<unknown>)(
          'm1',
          staffReq,
          't1/documents/uuid-medical.pdf',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('answers the retryable FILE.NOT_READY for a bound record still being inspected', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(material());
      prisma.file_records.findMany.mockResolvedValue([
        record({ ingest_state: 'quarantined' }),
      ]);
      await expect(
        controller.getDownloadUrl('m1', staffReq),
      ).rejects.toMatchObject({
        code: 'FILE.NOT_READY',
      });
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('throws 404 when signing yields no url', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(material());
      prisma.file_records.findMany.mockResolvedValue([record()]);
      storage.getSignedDownloadUrl.mockResolvedValue(undefined);
      await expect(
        controller.getDownloadUrl('m1', staffReq),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('lets a student download a material published to their enrolled class', async () => {
      const studentReq: any = {
        user: { sub: 'student-user', tenant_id: 't1' },
        userRoles: ['student'],
        authorizedRoleRows: [],
      };
      prisma.course_materials.findFirst
        .mockResolvedValueOnce(material({ class_id: 'c1' }))
        .mockResolvedValueOnce(material({ class_id: 'c1' }));
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'c1' } },
      ]);
      prisma.file_records.findMany.mockResolvedValue([record()]);
      storage.getSignedDownloadUrl.mockResolvedValue(
        'https://signed/notes.pdf',
      );

      await expect(
        controller.getDownloadUrl('m1', studentReq),
      ).resolves.toEqual({
        url: 'https://signed/notes.pdf',
      });
      const learnerQuery = prisma.course_materials.findFirst.mock.calls[1][0];
      expect(learnerQuery.where).toMatchObject({ id: 'm1', tenant_id: 't1' });
      expect(JSON.stringify(learnerQuery.where)).toContain('students_only');
    });

    it('answers 404 to a student the material is not published to', async () => {
      const studentReq: any = {
        user: { sub: 'student-user', tenant_id: 't1' },
        userRoles: ['student'],
        authorizedRoleRows: [],
      };
      prisma.course_materials.findFirst
        .mockResolvedValueOnce(material())
        .mockResolvedValueOnce(null);
      prisma.students.findFirst.mockResolvedValue({ id: 's1' });
      prisma.student_enrollments.findMany.mockResolvedValue([
        { class_sections: { class_id: 'c-other' } },
      ]);
      await expect(
        controller.getDownloadUrl('m1', studentReq),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('answers 404 without a material query to a learner with no visible scope', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(material());
      prisma.students.findFirst.mockResolvedValue(null);
      await expect(
        controller.getDownloadUrl(
          'm1',
          requestDouble({
            user: { sub: 'student-user', tenant_id: 't1' },
            userRoles: ['student'],
            authorizedRoleRows: [],
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      // Only the staff lookup ran; an empty audience never queries materials.
      expect(prisma.course_materials.findFirst).toHaveBeenCalledTimes(1);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('propagates a non-404 staff-lookup failure instead of trying the learner path', async () => {
      const outage = new Error('database unavailable');
      prisma.course_materials.findFirst.mockRejectedValue(outage);
      await expect(
        controller.getDownloadUrl(
          'm1',
          requestDouble({
            user: { sub: 'student-user', tenant_id: 't1' },
            userRoles: ['student'],
            authorizedRoleRows: [],
          }),
        ),
      ).rejects.toBe(outage);
      expect(prisma.students.findFirst).not.toHaveBeenCalled();
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('answers 404 to a staff caller with no authority and no learner role', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(material());
      await expect(
        controller.getDownloadUrl(
          'm1',
          requestDouble({
            user: { sub: 'u9', tenant_id: 't1' },
            userRoles: ['teacher'],
            authorizedRoleRows: [
              { role: 'teacher', organization_id: 'o-other' },
            ],
          }),
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(storage.getSignedDownloadUrl).not.toHaveBeenCalled();
    });

    it('throws 404 for a material outside the caller tenant', async () => {
      prisma.course_materials.findFirst.mockResolvedValue(null);
      await expect(
        controller.getDownloadUrl('m1', staffReq),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });
});
