import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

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
    lms_material_publication_versions: { findFirst: jest.fn() },
    lms_governance_versions: { findFirst: jest.fn() },
    lms_external_resource_registry: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    // Audited deletes append a chained audit fact in the same transaction (#894).
    ...auditFactsFake(),
    $transaction: jest.fn(),
  };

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
      ],
    }).compile();
    service = module.get(CourseMaterialsService);
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
    mockPrisma.lms_material_publication_versions.findFirst.mockResolvedValue(
      null,
    );
    mockPrisma.lms_external_resource_registry.findMany.mockResolvedValue([
      {
        host: 'example.org',
        allow_subdomains: false,
        path_prefix: '/',
        redirect_policy: 'none',
        tracking_params_allowed: false,
        age_safety_status: 'approved',
        accessibility_status: 'approved',
        link_status: 'available',
        alternative_url: null,
      },
    ]);
    mockPrisma.$transaction.mockImplementation((fn: any) => fn(mockPrisma));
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

  it('checks every supplied FK in-tenant before persisting the material', async () => {
    mockPrisma.subjects.findFirst.mockResolvedValue({
      id: SUBJECT,
      departments: { organization_id: 'org-1' },
    });
    mockPrisma.classes.findFirst.mockResolvedValue({
      id: CLASS,
      organization_id: 'org-1',
    });
    mockPrisma.course_materials.create.mockResolvedValue({ id: 'mat-1' });

    await expect(
      service.create(
        {
          title: 'Full linkage',
          subject_id: SUBJECT,
          class_id: CLASS,
          external_url: 'https://example.org/linkage',
        },
        'tenant-1',
        'user-1',
      ),
    ).resolves.toEqual({ id: 'mat-1' });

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
        course_id: null,
        subject_id: SUBJECT,
        class_id: CLASS,
        source_kind: 'external',
      }),
    });
  });

  it('FR-005: a course AND a class-plus-subject (both anchors) is refused before any row', async () => {
    mockPrisma.courses.findFirst.mockResolvedValue({ id: COURSE });
    mockPrisma.subjects.findFirst.mockResolvedValue({
      id: SUBJECT,
      departments: { organization_id: 'org-1' },
    });
    mockPrisma.classes.findFirst.mockResolvedValue({
      id: CLASS,
      organization_id: 'org-1',
    });

    await expect(
      service.create(
        {
          title: 'Both anchors',
          course_id: COURSE,
          subject_id: SUBJECT,
          class_id: CLASS,
          external_url: 'https://example.org/linkage',
        },
        'tenant-1',
        'user-1',
      ),
    ).rejects.toMatchObject({
      response: { code: 'LMS.MATERIAL.ANCHOR_INVALID' },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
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
        publication_state: 'draft',
        file_url:
          'https://example.supabase.co/storage/v1/object/public/uploads/tenant-1/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-mat-1.pdf',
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
        publication_state: 'draft',
        file_url:
          'https://example.supabase.co/storage/v1/object/public/uploads/tenant-1/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-mat-1.pdf',
      });

      await expect(
        service.remove('mat-1', 'tenant-1', 'user-1', ['admin']),
      ).rejects.toThrow();
      // A visible material beats a silently leaked one.
      expect(mockPrisma.course_materials.deleteMany).not.toHaveBeenCalled();
    });
  });
});
