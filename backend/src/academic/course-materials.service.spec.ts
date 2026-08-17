import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Foreign-key tenant guards on CourseMaterialsService.create.
 *
 * Prisma connects as service_role and BYPASSES RLS, so the explicit tenant_id
 * on each FK pre-check is the ONLY thing stopping a caller from attaching a
 * material row to another tenant's subject or class by guessing a UUID.
 * (The controller-level contract lives in course-materials-write.controller.spec.ts.)
 */
describe('CourseMaterialsService FK tenant guards', () => {
  let service: CourseMaterialsService;

  const mockPrisma = {
    organizations: { findFirst: jest.fn() },
    courses: { findFirst: jest.fn() },
    subjects: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    course_materials: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  const COURSE = '11111111-1111-1111-1111-111111111111';
  const SUBJECT = '22222222-2222-2222-2222-222222222222';
  const CLASS = '33333333-3333-3333-3333-333333333333';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseMaterialsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(CourseMaterialsService);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });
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
      select: { id: true },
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
      select: { id: true },
    });
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('checks every supplied FK in-tenant before persisting the material', async () => {
    mockPrisma.courses.findFirst.mockResolvedValue({ id: COURSE });
    mockPrisma.subjects.findFirst.mockResolvedValue({ id: SUBJECT });
    mockPrisma.classes.findFirst.mockResolvedValue({ id: CLASS });
    mockPrisma.course_materials.create.mockResolvedValue({ id: 'mat-1' });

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
    ).resolves.toEqual({ id: 'mat-1' });

    for (const [model, id] of [
      [mockPrisma.courses, COURSE],
      [mockPrisma.subjects, SUBJECT],
      [mockPrisma.classes, CLASS],
    ] as const) {
      expect(model.findFirst).toHaveBeenCalledWith({
        where: { id, tenant_id: 'tenant-1' },
        select: { id: true },
      });
    }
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
});
