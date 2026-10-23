import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { FilesScanService } from '../files/files-scan.service';
import { FileIngestState } from '../files/file-ingest-state';

const D = new Date('2026-01-01T00:00:00.000Z');
const materialRow = (over: Record<string, unknown> = {}) => ({
  id: 'mat-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  course_id: null,
  subject_id: null,
  class_id: null,
  title: 'Notes',
  description: null,
  material_type: 'document',
  file_url: null,
  external_url: null,
  file_size_bytes: null,
  duration_seconds: null,
  uploaded_by: 'user-1',
  visibility: 'private',
  display_order: null,
  created_at: D,
  updated_at: D,
  ...over,
});

/**
 * Foreign-key tenant guards on CourseMaterialsService.create.
 *
 * Prisma connects as service_role and BYPASSES RLS, so the explicit tenant_id
 * on each FK pre-check is the ONLY thing stopping a caller from attaching a
 * material row to another tenant's subject or class by guessing a UUID.
 * (The controller-level contract lives in course-materials-write.controller.spec.ts.)
 */
/** Storage double: remove() resolves, so the purge succeeds and the row drops. */
const storageRemove = jest.fn().mockResolvedValue({ data: [{}], error: null });
const mockSupabase = {
  getClient: () => ({ storage: { from: () => ({ remove: storageRemove }) } }),
};

describe('CourseMaterialsService FK tenant guards', () => {
  let service: CourseMaterialsService;

  const mockPrisma = {
    organizations: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    courses: { findFirst: jest.fn() },
    subjects: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    course_materials: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
    file_records: { findFirst: jest.fn(), updateMany: jest.fn() },
    $transaction: jest.fn(),
  };
  // In the delete transaction course_materials.findFirst is only the
  // legacy-purge probe ("another material still references this object?"),
  // kept apart from the lookup stub. Default: no other material.
  const otherMaterialProbe = jest.fn().mockResolvedValue(null);
  mockPrisma.$transaction.mockImplementation(
    (fn: (tx: unknown) => unknown, _opts?: unknown) =>
      fn({
        ...mockPrisma,
        course_materials: {
          ...mockPrisma.course_materials,
          findFirst: otherMaterialProbe,
        },
      }),
  );

  const COURSE = '11111111-1111-1111-1111-111111111111';
  const SUBJECT = '22222222-2222-2222-2222-222222222222';
  const CLASS = '33333333-3333-3333-3333-333333333333';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseMaterialsService,
        { provide: PrismaService, useValue: mockPrisma },
        // remove() purges the stored object BEFORE dropping the row, so the
        // service now needs a storage client. SupabaseModule is @Global() in
        // the app; an isolated TestingModule must provide it explicitly.
        { provide: SupabaseService, useValue: mockSupabase },
        {
          provide: FilesScanService,
          useValue: { reconcileFile: jest.fn() },
        },
      ],
    }).compile();
    service = module.get(CourseMaterialsService);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    // INV-STORAGE-006: no canonical record claims a key unless a test says.
    mockPrisma.file_records.findFirst.mockResolvedValue(null);
    mockPrisma.file_records.updateMany.mockResolvedValue({ count: 0 });
  });

  afterEach(() => jest.clearAllMocks());

  it('rejects a subject_id from another tenant and creates nothing', async () => {
    // Cross-tenant subject => the tenant-scoped lookup misses.
    mockPrisma.subjects.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        { title: 'Term 2 notes', subject_id: SUBJECT },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(mockPrisma.subjects.findFirst).toHaveBeenCalledWith({
      where: { id: SUBJECT, tenant_id: 'tenant-1' },
      select: { id: true, departments: { select: { organization_id: true } } },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('rejects a class_id from another tenant and creates nothing', async () => {
    mockPrisma.subjects.findFirst.mockResolvedValue({ id: SUBJECT });
    mockPrisma.classes.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        { title: 'Homework', subject_id: SUBJECT, class_id: CLASS },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);

    expect(mockPrisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: CLASS, tenant_id: 'tenant-1' },
      select: { id: true, organization_id: true },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it("rejects a department-bound subject in a school outside the author's scope", async () => {
    // user-1 only holds a teacher row for org-1; the subject's department
    // belongs to org-2, so a tenant-only check would have let it through.
    mockPrisma.subjects.findFirst.mockResolvedValue({
      id: SUBJECT,
      departments: { organization_id: 'org-2' },
    });

    await expect(
      service.create(
        { title: 'Cross-school notes', subject_id: SUBJECT },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('rejects a class and subject that belong to different schools', async () => {
    mockPrisma.subjects.findFirst.mockResolvedValue({
      id: SUBJECT,
      departments: { organization_id: 'org-2' },
    });
    mockPrisma.classes.findFirst.mockResolvedValue({
      id: CLASS,
      organization_id: 'org-1',
    });

    await expect(
      service.create(
        { title: 'Mismatch', subject_id: SUBJECT, class_id: CLASS },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('checks every supplied FK in-tenant before persisting the material', async () => {
    mockPrisma.courses.findFirst.mockResolvedValue({ id: COURSE });
    mockPrisma.subjects.findFirst.mockResolvedValue({ id: SUBJECT });
    mockPrisma.classes.findFirst.mockResolvedValue({
      id: CLASS,
      organization_id: 'org-1',
    });
    mockPrisma.course_materials.create.mockResolvedValue(materialRow());

    await expect(
      service.create(
        {
          title: 'Full linkage',
          course_id: COURSE,
          subject_id: SUBJECT,
          class_id: CLASS,
        },
        'tenant-1',
        'user-1',
      ),
    ).resolves.toMatchObject({ id: 'mat-1', file_url: null, has_file: false });

    expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
      where: { id: COURSE, tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(mockPrisma.subjects.findFirst).toHaveBeenCalledWith({
      where: { id: SUBJECT, tenant_id: 'tenant-1' },
      select: { id: true, departments: { select: { organization_id: true } } },
    });
    expect(mockPrisma.classes.findFirst).toHaveBeenCalledWith({
      where: { id: CLASS, tenant_id: 'tenant-1' },
      select: { id: true, organization_id: true },
    });
    expect(mockPrisma.course_materials.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        uploaded_by: 'user-1',
        course_id: COURSE,
        subject_id: SUBJECT,
        class_id: CLASS,
      }),
    });
  });

  describe('remove — storage object purge', () => {
    it('REGRESSION: purges the stored bytes BEFORE dropping the row', async () => {
      // DELETE /course-materials/:id dropped the row and left the object in
      // the bucket. Nothing pointed at it any more, so a "deleted" material
      // stayed readable at its public URL forever. The LMS route deletes from
      // this same table and has always purged first.
      storageRemove.mockClear();
      mockPrisma.course_materials.findFirst.mockResolvedValue({
        id: 'mat-1',
        organization_id: 'org-1',
        uploaded_by: 'user-1',
        file_url:
          'https://example.supabase.co/storage/v1/object/public/uploads/tenant-1/lms-materials/uuid-mat-1.pdf',
      });
      mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

      await service.remove('mat-1', 'tenant-1', 'user-1', ['admin']);

      expect(storageRemove).toHaveBeenCalled();
      expect(mockPrisma.course_materials.deleteMany).toHaveBeenCalled();
      // Bytes first: the purge must be ordered before the row delete.
      expect(storageRemove.mock.invocationCallOrder[0]).toBeLessThan(
        mockPrisma.course_materials.deleteMany.mock.invocationCallOrder[0],
      );
    });

    it('keeps the row when the object cannot be purged (fail closed)', async () => {
      storageRemove.mockClear();
      storageRemove.mockResolvedValueOnce({
        data: null,
        error: { message: 'bucket unavailable' },
      });
      mockPrisma.course_materials.findFirst.mockResolvedValue({
        id: 'mat-1',
        organization_id: 'org-1',
        uploaded_by: 'user-1',
        file_url:
          'https://example.supabase.co/storage/v1/object/public/uploads/tenant-1/lms-materials/uuid-mat-1.pdf',
      });

      await expect(
        service.remove('mat-1', 'tenant-1', 'user-1', ['admin']),
      ).rejects.toThrow();
      // A visible material beats a silently leaked one.
      expect(mockPrisma.course_materials.deleteMany).not.toHaveBeenCalled();
    });

    it('INV-STORAGE-006: never purges a client-supplied locator outside the legacy shape', async () => {
      storageRemove.mockClear();
      mockPrisma.course_materials.findFirst.mockResolvedValue({
        id: 'mat-1',
        organization_id: 'org-1',
        uploaded_by: 'user-1',
        file_url: 'tenant-1/documents/uuid-hr-record.pdf',
      });
      mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
      await service.remove('mat-1', 'tenant-1', 'user-1', ['admin']);
      expect(storageRemove).not.toHaveBeenCalled();
      expect(mockPrisma.course_materials.deleteMany).toHaveBeenCalled();
    });

    it('INV-STORAGE-006: retires the bound canonical record with the row', async () => {
      storageRemove.mockClear();
      mockPrisma.course_materials.findFirst.mockResolvedValue({
        id: 'mat-1',
        organization_id: 'org-1',
        uploaded_by: 'user-1',
        file_url: 'tenant-1/document/2026/0f0e.pdf',
      });
      mockPrisma.file_records.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
      await service.remove('mat-1', 'tenant-1', 'user-1', ['admin']);
      expect(mockPrisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({ data: { deleted_at: expect.any(Date) } }),
      );
      expect(storageRemove).not.toHaveBeenCalled();
    });
  });

  describe('create with a file (INV-STORAGE-006)', () => {
    const FILE_ID = 'a1b2c3d4-e5f6-4890-abcd-ef1234567890';
    const usable = {
      id: FILE_ID,
      tenant_id: 'tenant-1',
      path: 'tenant-1/document/2026/0f0e.pdf',
      file_name: 'notes.pdf',
      mime_type: 'application/pdf',
      size_bytes: BigInt(4096),
      object_etag: '"e"',
      ingest_state: FileIngestState.USABLE,
      scan_attempts: 1,
      scan_started_at: null,
    };

    it("binds the caller's usable document upload and stores only the server-held key", async () => {
      mockPrisma.courses.findFirst.mockResolvedValue({ id: COURSE });
      mockPrisma.file_records.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(usable);
      mockPrisma.file_records.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.course_materials.create.mockResolvedValue(
        materialRow({ file_url: usable.path, file_size_bytes: BigInt(4096) }),
      );

      const out = await service.create(
        { title: 'Notes', course_id: COURSE, file_id: FILE_ID },
        'tenant-1',
        'user-1',
      );

      const data = mockPrisma.course_materials.create.mock.calls[0][0].data;
      expect(data.file_url).toBe(usable.path);
      expect(data.file_size_bytes).toBe(BigInt(4096));
      expect(mockPrisma.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { entity_type: 'course_material', entity_id: 'mat-1' },
        }),
      );
      expect(out).toMatchObject({ file_url: null, has_file: true });
      expect(JSON.stringify(out)).not.toContain(usable.path);
    });

    it("never accepts someone else's upload", async () => {
      mockPrisma.courses.findFirst.mockResolvedValue({ id: COURSE });
      mockPrisma.file_records.findFirst.mockResolvedValue(null);
      await expect(
        service.create(
          { title: 'Notes', course_id: COURSE, file_id: FILE_ID },
          'tenant-1',
          'user-1',
        ),
      ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
      expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
    });
  });
});
