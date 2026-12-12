import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { CourseMaterialsWriteController } from './course-materials-write.controller';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { LmsCapabilityGuard } from '../lms/lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

/** Storage double: remove() resolves, so the purge succeeds and the row drops. */
const storageRemove = jest.fn().mockResolvedValue({ data: [{}], error: null });
const mockSupabase = {
  getClient: () => ({ storage: { from: () => ({ remove: storageRemove }) } }),
};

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
    lms_material_publication_versions: { findFirst: jest.fn() },
    lms_external_resource_registry: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    // Audited deletes append a chained audit fact in the same transaction (#894).
    ...auditFactsFake(),
    $transaction: jest.fn(),
  };

  /** One approved, healthy destination: example.org (FR-007). */
  const APPROVED_EXAMPLE_ORG = {
    host: 'example.org',
    allow_subdomains: false,
    path_prefix: '/',
    redirect_policy: 'none',
    tracking_params_allowed: false,
    age_safety_status: 'approved',
    accessibility_status: 'approved',
    link_status: 'available',
    alternative_url: null,
  };

  beforeEach(async () => {
    mockPrisma.lms_material_publication_versions.findFirst.mockResolvedValue(
      null,
    );
    mockPrisma.lms_external_resource_registry.findMany.mockResolvedValue([
      APPROVED_EXAMPLE_ORG,
    ]);
    mockPrisma.$transaction.mockImplementation((fn: any) => fn(mockPrisma));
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
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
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
    mockPrisma.course_materials.create.mockResolvedValue({ id: 'mat-1' });

    await controller.create(
      {
        title: 'Algebra notes',
        category: 'document',
        external_url: 'https://example.org/notes',
        file_size: 2048,
        course_id: '11111111-1111-1111-1111-111111111111',
      },
      req,
    );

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
          // No client Storage key is persisted (INV-STORAGE-003).
          file_url: null,
          external_url: 'https://example.org/notes',
          file_size_bytes: BigInt(2048),
          // FR-008: the source kind is recorded with the row; FR-009: never published on create.
          source_kind: 'external',
          visibility: 'private',
        }),
      }),
    );
  });

  it('FR-005: a material with no anchor is refused before any row exists', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    await expect(
      service.create(
        { title: 'Bare material', external_url: 'https://example.org/a' },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('FR-009: is_published on create is refused (publication is the versioned review/publish step)', async () => {
    await expect(
      service.create(
        {
          title: 'x',
          course_id: '11111111-1111-1111-1111-111111111111',
          external_url: 'https://example.org/a',
          is_published: true,
        },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.VERSION_CONFLICT' },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('FR-008: a link that is not on the approved registry is refused', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'course-1' });
    await expect(
      service.create(
        {
          title: 'x',
          course_id: '11111111-1111-1111-1111-111111111111',
          external_url: 'https://tracker.invalid/a',
        },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.EXTERNAL_RESOURCE.REFUSED' },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('applies null/default fallbacks when optional fields are omitted', async () => {
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'course-1' });
    mockPrisma.course_materials.create.mockResolvedValue({ id: 'mat-2' });

    await service.create(
      {
        title: 'Bare material',
        course_id: '11111111-1111-1111-1111-111111111111',
        external_url: 'https://example.org/a',
      },
      'tenant-1',
      'user-1',
    );

    const data = mockPrisma.course_materials.create.mock.calls[0][0].data;
    expect(data.description).toBeNull();
    expect(data.subject_id).toBeNull();
    expect(data.class_id).toBeNull();
    // category omitted -> default material_type.
    expect(data.material_type).toBe('document');
    expect(data.file_url).toBeNull();
    // file_size omitted -> file_size_bytes null (skips the BigInt arm).
    expect(data.file_size_bytes).toBeNull();
    expect(data.visibility).toBe('private');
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
      publication_state: 'draft',
    });
    mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

    const result = await controller.remove('mat-1', req);

    expect(mockPrisma.course_materials.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'mat-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        publication_state: 'draft',
      },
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
      publication_state: 'draft',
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

  it('FR-009: a published material is never hard-deleted through the academic route either', async () => {
    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: 'mat-1',
      organization_id: 'org-1',
      uploaded_by: 'user-1',
      publication_state: 'withdrawn',
    });
    mockPrisma.lms_material_publication_versions.findFirst.mockResolvedValue({
      id: 'v1',
    });
    await expect(controller.remove('mat-1', req)).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.HISTORY_RETAINED' },
    });
    expect(mockPrisma.course_materials.deleteMany).not.toHaveBeenCalled();
    expect(storageRemove).not.toHaveBeenCalled();
  });
});
