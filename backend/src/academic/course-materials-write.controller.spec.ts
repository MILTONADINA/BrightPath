import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CourseMaterialsWriteController } from './course-materials-write.controller';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { FilesScanService } from '../files/files-scan.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

/** Storage double: remove() resolves, so the purge succeeds and the row drops. */
const storageRemove = jest.fn().mockResolvedValue({ data: [{}], error: null });
const mockSupabase = {
  getClient: () => ({ storage: { from: () => ({ remove: storageRemove }) } }),
};
const D = new Date('2026-01-01T00:00:00.000Z');
const createdRow = (over: Record<string, unknown> = {}) => ({
  id: 'mat-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  course_id: null,
  subject_id: null,
  class_id: null,
  title: 't',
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

describe('CourseMaterialsWriteController + Service', () => {
  let controller: CourseMaterialsWriteController;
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
    file_records: {
      findFirst: jest.fn().mockResolvedValue(null),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    $transaction: jest.fn(),
  };
  mockPrisma.$transaction.mockImplementation(
    (fn: (tx: unknown) => unknown, _opts?: unknown) => fn(mockPrisma),
  );

  beforeEach(async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CourseMaterialsWriteController],
      providers: [
        CourseMaterialsService,
        { provide: PrismaService, useValue: mockPrisma },
        // remove() purges the stored object BEFORE dropping the row, so the
        // service now needs a storage client. SupabaseModule is @Global() in
        // the app; an isolated TestingModule must provide it explicitly.
        { provide: SupabaseService, useValue: mockSupabase },
        { provide: FilesScanService, useValue: { reconcileFile: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(CourseMaterialsWriteController);
    service = module.get(CourseMaterialsService);
  });

  afterEach(() => jest.clearAllMocks());

  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
  } as unknown as Request;

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  it('creates a material deriving tenant+uploader from JWT and mapping fields', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'course-1' });
    mockPrisma.course_materials.create.mockResolvedValue(createdRow());

    const out = await controller.create(
      {
        title: 'Algebra notes',
        category: 'document',
        file_size: 2048,
        is_published: true,
        course_id: '11111111-1111-1111-1111-111111111111',
      },
      req,
    );
    // INV-STORAGE-006: a link/metadata-only material carries no stored key.
    expect(out).toMatchObject({ id: 'mat-1', file_url: null, has_file: false });

    expect(mockPrisma.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'org-1', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(mockPrisma.course_materials.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          uploaded_by: 'user-1',
          material_type: 'document',
          file_url: null,
          file_size_bytes: BigInt(2048),
          visibility: 'students_only',
        }),
      }),
    );
  });

  it('applies null/default fallbacks when optional fields are omitted', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.course_materials.create.mockResolvedValue(
      createdRow({ id: 'mat-2' }),
    );

    await service.create({ title: 'Bare material' }, 'tenant-1', 'user-1');

    const data = mockPrisma.course_materials.create.mock.calls[0][0].data;
    expect(data.description).toBeNull();
    expect(data.course_id).toBeNull();
    expect(data.subject_id).toBeNull();
    expect(data.class_id).toBeNull();
    // category omitted -> default material_type.
    expect(data.material_type).toBe('document');
    expect(data.file_url).toBeNull();
    expect(data.external_url).toBeNull();
    // file_size omitted -> file_size_bytes null (skips the BigInt arm).
    expect(data.file_size_bytes).toBeNull();
    // is_published falsy -> the closed 'draft' vocabulary, never 'private'.
    expect(data.visibility).toBe('draft');
  });

  it('rejects when no organization resolves for the tenant', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue(null);
    await expect(
      service.create({ title: 'x' }, 'tenant-1', 'user-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects a cross-tenant course_id and does not create', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    // FK belongs to another tenant -> in-tenant lookup returns null.
    mockPrisma.courses.findFirst.mockResolvedValue(null);

    await expect(
      service.create(
        { title: 'x', course_id: '22222222-2222-2222-2222-222222222222' },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toThrow(NotFoundException);

    expect(mockPrisma.courses.findFirst).toHaveBeenCalledWith({
      where: {
        id: '22222222-2222-2222-2222-222222222222',
        tenant_id: 'tenant-1',
      },
      select: { id: true },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('rejects create with empty tenant context', async () => {
    await expect(service.create({ title: 'x' }, '', 'user-1')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('deletes a material scoped to tenant', async () => {
    // The caller (user-1) is the uploader, so the ownership check passes.
    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: 'mat-1',
      organization_id: 'org-1',
      uploaded_by: 'user-1',
    });
    mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

    const result = await controller.remove('mat-1', req);

    expect(mockPrisma.course_materials.deleteMany).toHaveBeenCalledWith({
      where: { id: 'mat-1', tenant_id: 'tenant-1' },
    });
    expect(result).toEqual({ success: true });
  });

  it('throws NotFound deleting a missing/cross-tenant material', async () => {
    mockPrisma.course_materials.findFirst.mockResolvedValue(null);
    await expect(service.remove('mat-1', 'tenant-1')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('R15: a plain teacher cannot hard-delete a material uploaded by ANOTHER teacher', async () => {
    const { ForbiddenException } = require('@nestjs/common');
    // material owned by a different teacher; caller (user-1) is a plain teacher
    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: 'mat-1',
      organization_id: 'org-1',
      uploaded_by: 'other-teacher',
    });
    await expect(
      service.remove('mat-1', 'tenant-1', 'user-1', ['teacher']),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockPrisma.course_materials.deleteMany).not.toHaveBeenCalled();
  });

  it('R15: a privileged role (principal) may delete any material', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'org-1' },
    ]);
    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: 'mat-1',
      organization_id: 'org-1',
      uploaded_by: 'other-teacher',
    });
    mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });
    await expect(
      service.remove('mat-1', 'tenant-1', 'user-1', ['principal']),
    ).resolves.toEqual({ success: true });
  });

  it('does not let an admin row in A delete a material in B', async () => {
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'org-a' },
      { role: 'student', organization_id: 'org-b' },
    ]);
    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: 'mat-b',
      organization_id: 'org-b',
      uploaded_by: 'other-teacher',
      file_url: null,
    });

    await expect(controller.remove('mat-b', req)).rejects.toThrow(
      'Your role is not scoped to the material school',
    );
    expect(mockPrisma.course_materials.deleteMany).not.toHaveBeenCalled();
  });

  describe('AcademicCreateCourseMaterialDto (INV-STORAGE-006)', () => {
    const { ValidationPipe } = require('@nestjs/common');
    const {
      AcademicCreateCourseMaterialDto,
    } = require('./dto/course-material.dto');
    const pipe = new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    });
    const validate = (body: unknown) =>
      pipe.transform(body, {
        type: 'body',
        metatype: AcademicCreateCourseMaterialDto,
      });

    it('accepts a v4 file_id', async () => {
      await expect(
        validate({
          title: 't',
          file_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
        }),
      ).resolves.toMatchObject({
        file_id: 'a1b2c3d4-e5f6-4890-abcd-ef1234567890',
      });
    });

    it.each([
      [
        'a client storage path (file_path)',
        { file_path: 'tenant-1/documents/victim.pdf' },
      ],
      [
        'a path smuggled as file_id',
        { file_id: 'tenant-1/document/2026/x.pdf' },
      ],
      ['a malformed file_id', { file_id: '123' }],
    ])('rejects %s', async (_label, extra) => {
      await expect(validate({ title: 't', ...extra })).rejects.toThrow();
    });
  });
});
