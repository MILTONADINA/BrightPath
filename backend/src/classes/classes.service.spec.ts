import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { ClassesService } from './classes.service';
import { ClassesGradeLevelsService } from './classes-grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';
import { expectNoPrismaCall } from '../academic/prisma-untouched.spec-helper';
import {
  CLASS_TEACHER_SELECT,
  CLASS_WITH_TEACHER_INCLUDE,
} from './class-teacher-select';

describe('ClassesService', () => {
  let service: ClassesService;
  const tenantWideScope = { tenantWide: true, organizationIds: [] };

  const mockPrismaService = {
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
    classes: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    class_enrollments: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    class_subjects: {
      findMany: jest.fn(),
    },
    subject_catalogue_versions: { findMany: jest.fn().mockResolvedValue([]) },
    class_sections: {
      findFirst: jest.fn().mockResolvedValue({
        id: 'section-1',
        classes: { organization_id: 'org1' },
      }),
    },
    student_enrollments: {
      count: jest.fn(),
    },
    // R18-01: FK-tenant guard reads (assertClassFksInTenant).
    staff: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    grade_levels: {
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    organizations: {
      findFirst: jest.fn(),
      findMany: jest.fn().mockResolvedValue([{ id: 'org1' }]),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
  };

  beforeEach(async () => {
    // Individual legacy describe blocks replace this delegate. Recreate the
    // complete scoped-section contract for every test so later suites cannot
    // inherit a partial mock from an earlier test.
    (mockPrismaService as any).class_sections = {
      findFirst: jest.fn().mockResolvedValue({
        id: 'section-1',
        classes: { organization_id: 'org1' },
      }),
      findMany: jest.fn(),
      count: jest.fn(),
      updateMany: jest.fn(),
    };
    mockPrismaService.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ClassesService,
        ClassesGradeLevelsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ClassesService>(ClassesService);
    const originalCreate = service.create.bind(service);
    service.create = ((data, scope = tenantWideScope) =>
      originalCreate(data, scope)) as typeof service.create;
    const originalFindOne = service.findOne.bind(service);
    service.findOne = ((id, tenantId, scope = tenantWideScope) =>
      originalFindOne(id, tenantId, scope)) as typeof service.findOne;
    const originalUpdate = service.update.bind(service);
    service.update = ((id, tenantId, data, scope = tenantWideScope) =>
      originalUpdate(id, tenantId, data, scope)) as typeof service.update;
    const originalRemove = service.remove.bind(service);
    service.remove = ((id, tenantId, scope = tenantWideScope) =>
      originalRemove(id, tenantId, scope)) as typeof service.remove;
    const originalSubjects = service.getSubjects.bind(service);
    service.getSubjects = ((id, tenantId, scope = tenantWideScope) =>
      originalSubjects(id, tenantId, scope)) as typeof service.getSubjects;
    const originalCount = service.getStudentCount.bind(service);
    service.getStudentCount = ((id, tenantId, scope = tenantWideScope) =>
      originalCount(id, tenantId, scope)) as typeof service.getStudentCount;
    const originalTimetable = service.getTimetable.bind(service);
    service.getTimetable = ((id, tenantId, scope = tenantWideScope) =>
      originalTimetable(id, tenantId, scope)) as typeof service.getTimetable;
    const originalRemoveGrade = service.removeGradeLevel.bind(service);
    service.removeGradeLevel = ((id, tenantId, actor = 'admin-1') =>
      originalRemoveGrade(
        id,
        tenantId,
        actor,
      )) as typeof service.removeGradeLevel;
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // =========================================================================
  // getSubjects
  // =========================================================================
  describe('getSubjects', () => {
    it('queries class_subjects scoped by class section and tenant', async () => {
      const rows = [{ id: 'cs-1', subjects: { id: 's-1', name: 'Math' } }];
      mockPrismaService.class_subjects.findMany.mockResolvedValue(rows);

      const result = await service.getSubjects('class-1', 'tenant-1');

      expect(mockPrismaService.class_subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { class_section_id: 'class-1', tenant_id: 'tenant-1' },
        }),
      );
      expect(result).toBe(rows);
    });

    it('rejects a section owned by another school before reading subjects', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);

      await expect(
        service.getSubjects('section-b', 'tenant-1', {
          tenantWide: false,
          organizationIds: ['school-a'],
        }),
      ).rejects.toThrow('Class section not found');
      expect(mockPrismaService.class_sections.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'section-b',
            tenant_id: 'tenant-1',
            classes: {
              is: {
                tenant_id: 'tenant-1',
                organization_id: { in: ['school-a'] },
              },
            },
          },
        }),
      );
      expect(mockPrismaService.class_subjects.findMany).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // create (createClass)
  // =========================================================================
  describe('create', () => {
    beforeEach(() => {
      // FK-tenant guard passes by default; individual tests override to simulate
      // a cross-tenant FK miss.
      mockPrismaService.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay1',
      });
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl1' });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org1',
      });
    });

    it('should create a class and auto-create default section in a transaction', async () => {
      const input = {
        tenant_id: 'tenant-1',
        name: 'Grade 1',
        code: 'G1',
        academic_year_id: 'ay1',
        grade_level_id: 'gl1',
        capacity: 30,
        room_number: 'R101',
      };
      const newClass = { id: 'c1', ...input };
      const mockTx = {
        classes: { create: jest.fn().mockResolvedValue(newClass) },
        class_sections: { create: jest.fn().mockResolvedValue({ id: 'cs1' }) },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));

      const result = await service.create(input as any);

      expect(result).toEqual(newClass);
      expect(mockTx.classes.create).toHaveBeenCalledWith({ data: input });
      expect(mockTx.class_sections.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            // Namespaced per class to avoid the (tenant,name,year) unique clash.
            name: 'Grade 1 - Stream A',
            code: 'G1-A',
            class_id: 'c1',
          }),
        }),
      );
    });

    it('should handle class with no code', async () => {
      const input = {
        tenant_id: 'tenant-1',
        name: 'Grade 1',
        academic_year_id: 'ay1',
        grade_level_id: 'gl1',
      };
      const newClass = { id: 'c1', ...input };
      const mockTx = {
        classes: { create: jest.fn().mockResolvedValue(newClass) },
        class_sections: { create: jest.fn().mockResolvedValue({ id: 'cs1' }) },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(mockTx));

      await service.create(input as any);

      expect(mockTx.class_sections.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            code: undefined,
          }),
        }),
      );
    });

    // R18-01: a client-supplied FK pointing at another tenant's row must 404
    // BEFORE the class row is written — otherwise findOne's include:{staff:true}
    // would later leak the foreign staff member's PII to the caller.
    it('rejects a cross-tenant class_teacher_id (staff) before writing', async () => {
      mockPrismaService.staff.findFirst.mockResolvedValue(null); // foreign staff
      const tx = {
        classes: { create: jest.fn() },
        class_sections: { create: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(tx));

      await expect(
        service.create({
          tenant_id: 'tenant-1',
          name: 'Grade 1',
          academic_year_id: 'ay1',
          grade_level_id: 'gl1',
          organization_id: 'org1',
          class_teacher_id: 'foreign-staff',
        } as any),
      ).rejects.toThrow('Class teacher not found');

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-staff',
          tenant_id: 'tenant-1',
          organization_id: 'org1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(tx.classes.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant academic_year_id before writing', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);
      const tx = {
        classes: { create: jest.fn() },
        class_sections: { create: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(tx));

      await expect(
        service.create({
          tenant_id: 'tenant-1',
          name: 'Grade 1',
          academic_year_id: 'foreign-ay',
          grade_level_id: 'gl1',
        } as any),
      ).rejects.toThrow('Academic year not found');
      expect(tx.classes.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant grade_level_id before writing', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      const tx = {
        classes: { create: jest.fn() },
        class_sections: { create: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(tx));

      await expect(
        service.create({
          tenant_id: 'tenant-1',
          name: 'Grade 1',
          academic_year_id: 'ay1',
          grade_level_id: 'foreign-gl',
        } as any),
      ).rejects.toThrow('Grade level not found');
      expect(tx.classes.create).not.toHaveBeenCalled();
    });

    it('requires the grade level to be global or owned by the class school', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      const tx = {
        classes: { create: jest.fn() },
        class_sections: { create: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(tx));

      await expect(
        service.create({
          tenant_id: 'tenant-1',
          name: 'Grade 1',
          academic_year_id: 'ay1',
          grade_level_id: 'school-b-grade',
          organization_id: 'school-a',
        } as any),
      ).rejects.toThrow('Grade level not found');

      expect(mockPrismaService.grade_levels.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'school-b-grade',
          tenant_id: 'tenant-1',
          OR: [{ organization_id: 'school-a' }, { organization_id: null }],
        },
        select: { id: true },
      });
      expect(tx.classes.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant organization_id before writing', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);
      const tx = {
        classes: { create: jest.fn() },
        class_sections: { create: jest.fn() },
      };
      (mockPrismaService as any).$transaction = jest.fn((cb) => cb(tx));

      await expect(
        service.create({
          tenant_id: 'tenant-1',
          name: 'Grade 1',
          academic_year_id: 'ay1',
          grade_level_id: 'gl1',
          organization_id: 'foreign-org',
        } as any),
      ).rejects.toThrow('Organization not found');
      expect(tx.classes.create).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // findAll (getClasses)
  // =========================================================================
  describe('findAll', () => {
    const mockProfile = { tenant_id: 'tenant-1' };

    beforeEach(() => {
      (mockPrismaService as any).profiles = { findUnique: jest.fn() };
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
    });

    it('should return paginated classes for a user', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([
        {
          id: 'c1',
          name: 'Grade 1',
          class_sections: [
            { _count: { student_enrollments: 12 } },
            { _count: { student_enrollments: 8 } },
          ],
        },
      ]);
      mockPrismaService.classes.count.mockResolvedValue(1);

      const result = await service.findAll('user-1');

      expect(result.data).toHaveLength(1);
      expect(result.meta.total).toBe(1);
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(25);
      expect(result.data[0]._count.student_enrollments).toBe(20);
    });

    it('filters to schools carried by class-route-authorizing rows only', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(0);

      await service.findAll('user-1');

      const expectedWhere = expect.objectContaining({
        tenant_id: 'tenant-1',
        organization_id: { in: ['school-a'] },
      });
      expect(mockPrismaService.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      );
      expect(mockPrismaService.classes.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
    });

    // PII clamp: the class teacher (staff) must be projected via a NARROW
    // select, never the full row. These lists reach STUDENT/TEACHER callers,
    // so salary/national_id/bank_*/tax_pin/nssf/nhif/tsc/date_of_birth/address/
    // emergency_* must never be selected.
    it('projects only the narrow PII-clamped class-teacher fields', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(0);

      await service.findAll('user-1');

      expect(mockPrismaService.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: expect.objectContaining(CLASS_WITH_TEACHER_INCLUDE),
        }),
      );
      // The staff relation is a select (not include:true) listing only safe keys.
      expect(CLASS_WITH_TEACHER_INCLUDE.staff).toEqual({
        select: CLASS_TEACHER_SELECT,
      });
      const staffKeys = Object.keys(CLASS_TEACHER_SELECT);
      expect(staffKeys).toEqual([
        'id',
        'staff_number',
        'designation',
        'profiles',
      ]);
      for (const banned of [
        'salary',
        'national_id',
        'bank_name',
        'bank_account_number',
        'tax_pin',
        'nssf_number',
        'nhif_number',
        'tsc_number',
        'date_of_birth',
        'address',
        'emergency_contact_name',
      ]) {
        expect(staffKeys).not.toContain(banned);
      }
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('bad-user')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should throw ForbiddenException when profile has null tenant_id', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.findAll('user-1')).rejects.toThrow(
        'Tenant not found',
      );
    });

    it('should apply academicYearId filter', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(0);

      await service.findAll('user-1', { academicYearId: 'ay1' });

      expect(mockPrismaService.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay1' }),
        }),
      );
    });

    it('should apply teacherId filter', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(0);

      await service.findAll('user-1', { teacherId: 't1' });

      expect(mockPrismaService.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ class_teacher_id: 't1' }),
        }),
      );
    });

    it('should paginate correctly', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(100);

      const result = await service.findAll('user-1', { page: 3, limit: 10 });

      expect(mockPrismaService.classes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
      expect(result.meta.hasMore).toBe(true);
    });

    it('should report hasMore false on last page', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(
        mockProfile,
      );
      mockPrismaService.classes.findMany.mockResolvedValue([]);
      mockPrismaService.classes.count.mockResolvedValue(5);

      const result = await service.findAll('user-1', { page: 1, limit: 25 });

      expect(result.meta.hasMore).toBe(false);
    });
  });

  // =========================================================================
  // findAllSections (class section dropdowns)
  // =========================================================================
  describe('findAllSections', () => {
    beforeEach(() => {
      (mockPrismaService as any).profiles = { findUnique: jest.fn() };
      (mockPrismaService as any).class_sections = {
        findMany: jest.fn(),
        count: jest.fn().mockResolvedValue(0),
      };
    });

    it('returns tenant-scoped section ids and enrollment context in a reconciled page', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const rows = [
        {
          id: 's1',
          name: 'Stream A',
          class_id: 'c1',
          grade_level_id: 'g1',
          academic_year_id: 'y1',
          created_at: new Date('2026-01-01T00:00:00Z'),
          classes: { name: 'Form 1' },
        },
      ];
      (mockPrismaService as any).class_sections.findMany.mockResolvedValue(
        rows,
      );
      (mockPrismaService as any).class_sections.count.mockResolvedValue(1);

      const result = await service.findAllSections('user-1');

      expect(
        (mockPrismaService as any).class_sections.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', is_active: true },
          select: expect.objectContaining({
            id: true,
            name: true,
            class_id: true,
            grade_level_id: true,
            academic_year_id: true,
          }),
          take: 101,
        }),
      );
      expect(result.data).toEqual(rows);
      expect(result.meta).toEqual({
        total: 1,
        limit: 100,
        hasMore: false,
        nextCursor: null,
      });
      expect(result.data).toHaveLength(result.meta.total);
    });

    it('honours an explicit offset page and limit with stable ordering', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).class_sections.findMany.mockResolvedValue([]);
      (mockPrismaService as any).class_sections.count.mockResolvedValue(205);

      const result = await service.findAllSections('user-1', {
        page: 3,
        limit: 25,
      });

      expect(
        (mockPrismaService as any).class_sections.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 50,
          take: 25,
          orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        }),
      );
      expect(result.meta).toEqual({
        total: 205,
        page: 3,
        limit: 25,
        hasMore: true,
      });
    });

    it('limits the section picker to schools from authorizing role rows', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
        { role: 'student', organization_id: 'school-b' },
      ]);
      (mockPrismaService as any).class_sections.findMany.mockResolvedValue([]);
      (mockPrismaService as any).class_sections.count.mockResolvedValue(0);

      await service.findAllSections('user-1');

      const expectedWhere = {
        tenant_id: 'tenant-1',
        is_active: true,
        classes: {
          is: { organization_id: { in: ['school-a'] } },
        },
      };
      expect(
        (mockPrismaService as any).class_sections.findMany,
      ).toHaveBeenCalledWith(expect.objectContaining({ where: expectedWhere }));
      expect(
        (mockPrismaService as any).class_sections.count,
      ).toHaveBeenCalledWith({ where: expectedWhere });
    });

    it('throws ForbiddenException when the user has no tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAllSections('bad-user')).rejects.toThrow(
        'Tenant not found',
      );
    });
  });

  // =========================================================================
  // update (updateClass)
  // =========================================================================
  describe('update', () => {
    it('should update a class after verifying existence', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue({
        id: 'c1',
        tenant_id: 'tenant-1',
      });
      const updated = { id: 'c1', name: 'Grade 1 Updated' };
      mockPrismaService.classes.update.mockResolvedValue(updated);

      const result = await service.update('c1', 'tenant-1', {
        name: 'Grade 1 Updated',
      });

      expect(result.name).toBe('Grade 1 Updated');
    });

    it('should throw NotFoundException for non-existent class', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(
        service.update('bad', 'tenant-1', { name: 'X' }),
      ).rejects.toThrow('Class not found');
    });

    it('rejects a same-tenant class owned by another school before update', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue({
        id: 'class-b',
        tenant_id: 'tenant-1',
        organization_id: 'school-b',
      });

      await expect(
        service.update(
          'class-b',
          'tenant-1',
          { name: 'Unauthorized rename' },
          { tenantWide: false, organizationIds: ['school-a'] },
        ),
      ).rejects.toThrow(/not scoped to the class school/i);
      expect(mockPrismaService.classes.update).not.toHaveBeenCalled();
    });

    // R18-01: re-pointing class_teacher_id at another tenant's staff via PATCH
    // must 404 before the update — the row already passed the tenant check, so
    // without this guard the foreign staff PII would leak via findOne.
    it('rejects a cross-tenant class_teacher_id on update before writing', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue({
        id: 'c1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue(null); // foreign staff

      await expect(
        service.update('c1', 'tenant-1', {
          class_teacher_id: 'foreign-staff',
        }),
      ).rejects.toThrow('Class teacher not found');

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'foreign-staff',
          tenant_id: 'tenant-1',
          deleted_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.classes.update).not.toHaveBeenCalled();
    });

    it('allows a patch with no FK fields (guard makes no lookups)', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue({
        id: 'c1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.classes.update.mockResolvedValue({ id: 'c1' });

      await service.update('c1', 'tenant-1', { name: 'Renamed' });

      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.academic_years.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.classes.update).toHaveBeenCalled();
    });
  });

  // =========================================================================
  // remove (deleteClass — soft delete)
  // =========================================================================
  describe('remove', () => {
    it('should soft-delete a class by setting is_active to false', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue({
        id: 'c1',
        tenant_id: 'tenant-1',
      });
      mockPrismaService.classes.update.mockResolvedValue({
        id: 'c1',
        is_active: false,
      });
      // Soft-delete now cascades to class_sections inside a transaction.
      (mockPrismaService as any).class_sections = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'section-1',
          classes: { organization_id: 'org1' },
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
      (mockPrismaService as any).$transaction = jest.fn(async (fn: any) =>
        fn(mockPrismaService),
      );

      const result = await service.remove('c1', 'tenant-1');

      expect(result.is_active).toBe(false);
      expect(mockPrismaService.classes.update).toHaveBeenCalledWith({
        where: { id: 'c1' },
        data: { is_active: false },
      });
      // Cascade: the class's sections are deactivated too.
      expect(mockPrismaService.class_sections.updateMany).toHaveBeenCalledWith({
        where: { class_id: 'c1', tenant_id: 'tenant-1', is_active: true },
        data: { is_active: false },
      });
    });

    it('should throw NotFoundException for non-existent class', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Class not found',
      );
    });
  });

  // =========================================================================
  // createGradeLevel
  // =========================================================================
  describe('createGradeLevel', () => {
    beforeEach(() => {
      (mockPrismaService as any).profiles = { findUnique: jest.fn() };
      (mockPrismaService as any).grade_levels = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        deleteMany: jest.fn(),
      };
    });

    it('should create a grade level for the user tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: 'org1',
      });
      mockPrismaService.organizations.findMany.mockResolvedValue([
        { id: 'org1' },
      ]);
      const input = { name: 'Grade 1', level_order: 1 };
      const created = { id: 'gl1', ...input, tenant_id: 'tenant-1' };
      (mockPrismaService as any).grade_levels.create.mockResolvedValue(created);

      const result = await service.createGradeLevel('user-1', input as any);

      expect(result).toEqual(created);
      expect(
        (mockPrismaService as any).grade_levels.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            organization_id: 'org1',
          }),
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(null);

      await expect(
        service.createGradeLevel('bad-user', { name: 'X' } as any),
      ).rejects.toThrow('Tenant not found');
    });

    // R53-01: a client organization_id pointing at another tenant's org must be
    // rejected BEFORE the write (Prisma bypasses RLS).
    it('rejects a cross-tenant organization_id', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      (mockPrismaService as any).organizations.findFirst.mockResolvedValue(
        null,
      );

      await expect(
        service.createGradeLevel('user-1', {
          name: 'Grade 1',
          organization_id: 'foreign-org',
        } as any),
      ).rejects.toThrow(/not found/i);
      expect(
        (mockPrismaService as any).grade_levels.create,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // findAllGradeLevels (getGradeLevels)
  // =========================================================================
  describe('findAllGradeLevels', () => {
    beforeEach(() => {
      (mockPrismaService as any).profiles = { findUnique: jest.fn() };
      (mockPrismaService as any).grade_levels = { findMany: jest.fn() };
    });

    it('should return grade levels for the user tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const levels = [{ id: 'gl1', name: 'Grade 1' }];
      (mockPrismaService as any).grade_levels.findMany.mockResolvedValue(
        levels,
      );

      const result = await service.findAllGradeLevels('user-1');

      expect(result).toEqual(levels);
      expect(
        (mockPrismaService as any).grade_levels.findMany,
      ).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: [{ level: 'asc' }, { name: 'asc' }, { id: 'asc' }],
      });
    });

    it('does not fabricate completeness by capping a tenant with 101 levels', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      const levels = Array.from({ length: 101 }, (_, i) => ({
        id: `grade-W007-${i + 1}`,
        name: `Grade ${i + 1}`,
      }));
      (mockPrismaService as any).grade_levels.findMany.mockResolvedValue(
        levels,
      );

      const result = await service.findAllGradeLevels('user-1');

      expect(result.length).toBeGreaterThan(0);
      expect(result).toHaveLength(101);
      expect(
        (mockPrismaService as any).grade_levels.findMany,
      ).toHaveBeenCalledWith(
        expect.not.objectContaining({ take: expect.any(Number) }),
      );
    });

    it('returns only global levels and levels owned by an authorized school', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'deputy_academics', organization_id: 'school-a' },
      ]);
      (mockPrismaService as any).grade_levels.findMany.mockResolvedValue([]);

      await service.findAllGradeLevels('user-1');

      expect(
        (mockPrismaService as any).grade_levels.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            AND: [
              {
                OR: [
                  { organization_id: { in: ['school-a'] } },
                  { organization_id: null },
                ],
              },
            ],
          },
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      (mockPrismaService as any).profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAllGradeLevels('bad-user')).rejects.toThrow(
        'Tenant not found',
      );
    });
  });

  // =========================================================================
  // updateGradeLevel
  // =========================================================================
  describe('updateGradeLevel', () => {
    beforeEach(() => {
      mockPrismaService.$transaction.mockImplementation(
        (work: (tx: object) => Promise<unknown>) => work(mockPrismaService),
      );
      (mockPrismaService as any).grade_levels = {
        findFirst: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      };
    });

    it('should update a grade level after verifying existence', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
      });
      const updated = { id: 'gl1', name: 'Grade 1 Updated' };
      (mockPrismaService as any).grade_levels.update.mockResolvedValue(updated);
      mockPrismaService.grade_levels.findFirst
        .mockReset()
        .mockResolvedValueOnce({ id: 'gl1', organization_id: null })
        .mockResolvedValue(updated);

      const result = await service.updateGradeLevel(
        'gl1',
        'tenant-1',
        { name: 'Grade 1 Updated' },
        'actor-1',
      );

      expect(result.name).toBe('Grade 1 Updated');
    });

    it('should throw NotFoundException for non-existent grade level', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue(null);

      await expect(
        service.updateGradeLevel('bad', 'tenant-1', { name: 'X' }, 'actor-1'),
      ).rejects.toThrow('Grade level not found');
    });
  });

  // =========================================================================
  // removeGradeLevel (deleteGradeLevel)
  // =========================================================================
  describe('removeGradeLevel', () => {
    beforeEach(() => {
      (mockPrismaService as any).grade_levels = {
        findFirst: jest.fn(),
        updateMany: jest.fn(),
        deleteMany: jest.fn(),
      };
    });

    it('archives a truly empty grade level after verifying existence', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
      });
      (mockPrismaService as any).grade_levels.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.removeGradeLevel('gl1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
      expect(
        (mockPrismaService as any).grade_levels.updateMany,
      ).toHaveBeenCalledWith({
        where: { id: 'gl1', tenant_id: 'tenant-1' },
        data: expect.objectContaining({
          is_active: false,
          updated_at: expect.any(Date),
        }),
      });
      expect(
        (mockPrismaService as any).grade_levels.deleteMany,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for non-existent grade level', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue(null);

      await expect(service.removeGradeLevel('bad', 'tenant-1')).rejects.toThrow(
        'Grade level not found',
      );
    });

    it('rejects deletion of another school grade level', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue({
        id: 'grade-b',
        organization_id: 'school-b',
      });
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'school-a' },
      ]);

      await expect(
        service.removeGradeLevel('grade-b', 'tenant-1', 'admin-a'),
      ).rejects.toThrow(/not scoped to the grade-level school/i);
      expect(
        (mockPrismaService as any).grade_levels.updateMany,
      ).not.toHaveBeenCalled();
    });

    it('preserves fee and exam records by archiving the grade level', async () => {
      (mockPrismaService as any).grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
        fee_structures: [{ id: 'fee-W007' }],
        exam_timetable_entries: [{ id: 'exam-W007' }],
      });
      (mockPrismaService as any).grade_levels.updateMany.mockResolvedValue({
        count: 1,
      });

      await expect(
        service.removeGradeLevel('gl1', 'tenant-1'),
      ).resolves.toEqual({
        count: 1,
      });
      expect(
        (mockPrismaService as any).grade_levels.updateMany,
      ).toHaveBeenCalled();
      expect(
        (mockPrismaService as any).grade_levels.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });

  // =========================================================================
  // getClassSections (via findOne which returns class with sections context)
  // =========================================================================
  describe('findOne', () => {
    it('should return a class by id and tenant', async () => {
      const cls = {
        id: 'c1',
        name: 'Grade 1',
        grade_levels: {},
        academic_years: {},
        staff: {},
      };
      mockPrismaService.classes.findFirst.mockResolvedValue(cls);

      const result = await service.findOne('c1', 'tenant-1');

      expect(result).toEqual(cls);
      expect(mockPrismaService.classes.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'c1', tenant_id: 'tenant-1' },
          // PII clamp: class teacher projected via the narrow select, not full row.
          include: CLASS_WITH_TEACHER_INCLUDE,
        }),
      );
      expect(
        (CLASS_WITH_TEACHER_INCLUDE.staff as { select: object }).select,
      ).toBe(CLASS_TEACHER_SELECT);
    });

    // BUG-01: a missing / foreign-tenant class was a 200 with a null body.
    it('throws NotFound when class not found', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('binds a class detail read to the caller school scope', async () => {
      mockPrismaService.classes.findFirst.mockResolvedValue(null);

      await expect(
        service.findOne('class-b', 'tenant-1', {
          tenantWide: false,
          organizationIds: ['school-a'],
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.classes.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'class-b',
            tenant_id: 'tenant-1',
            organization_id: { in: ['school-a'] },
          },
        }),
      );
    });
  });

  describe('getStudentCount', () => {
    it('should count active enrollments on class_section_id (not class_id)', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(15);
      const result = await service.getStudentCount('c1', 't1');
      expect(result).toBe(15);
      expect(mockPrismaService.student_enrollments.count).toHaveBeenCalledWith({
        where: {
          class_section_id: 'c1',
          tenant_id: 't1',
          deleted_at: null,
          status: { in: ['active', 'enrolled'] },
        },
      });
    });

    it('should rethrow on DB error (never mask a failure as an empty class)', async () => {
      mockPrismaService.student_enrollments.count.mockRejectedValue(
        new Error('fail'),
      );
      await expect(service.getStudentCount('c1', 't1')).rejects.toThrow('fail');
    });
  });

  describe('getTimetable (line 86)', () => {
    it('should query timetable_entries for classId and tenantId', async () => {
      (mockPrismaService as any).timetable_entries = {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'tt1',
            day_of_week: 1,
            start_time: '08:00',
            subjects: { name: 'Math' },
          },
        ]),
      };
      const result = await service.getTimetable('class-1', 'tenant-1');
      expect(
        (mockPrismaService as any).timetable_entries.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { class_section_id: 'class-1', tenant_id: 'tenant-1' },
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('rejects another school section before reading its timetable', async () => {
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);
      (mockPrismaService as any).timetable_entries = { findMany: jest.fn() };

      await expect(
        service.getTimetable('section-b', 'tenant-1', {
          tenantWide: false,
          organizationIds: ['school-a'],
        }),
      ).rejects.toThrow('Class section not found');
      expect(
        (mockPrismaService as any).timetable_entries.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('getStudentCount with no arguments rejects a missing section before counting', async () => {
      jest.clearAllMocks();
      mockPrismaService.class_sections.findFirst.mockResolvedValue(null);

      await expect(
        Reflect.apply(service.getStudentCount, service, []),
      ).rejects.toMatchObject({
        name: 'ForbiddenException',
        message: 'Tenant context required',
      });
      expect(mockPrismaService.class_sections.findFirst).not.toHaveBeenCalled();
      expect(
        mockPrismaService.student_enrollments.count,
      ).not.toHaveBeenCalled();
      expectNoPrismaCall(mockPrismaService);
    });

    // INV-TENANCY-001: without a tenant both filters lose `tenant_id`, so
    // another tenant's section would be found and its learners counted.
    it.each<[string, unknown[], string, string]>([
      [
        'tenant id',
        ['foreign-section', undefined],
        'ForbiddenException',
        'Tenant context required',
      ],
      [
        'section id',
        [undefined, 't1'],
        'NotFoundException',
        'Class section not found',
      ],
    ])(
      'getStudentCount with no %s refuses before any query',
      async (_missing, ids, name, message) => {
        jest.clearAllMocks();
        // Behaves like the database: an undefined filter matches every row.
        const matches = (where: object, row: Record<string, string>) =>
          Object.entries(where).every(
            ([key, v]) => typeof v !== 'string' || row[key] === v,
          );
        const sections = [
          { id: 'foreign-section', tenant_id: 'other' },
          { id: 'own-section', tenant_id: 't1' },
        ];
        const learners = [
          { class_section_id: 'foreign-section', tenant_id: 'other' },
          { class_section_id: 'own-section', tenant_id: 't1' },
        ];
        mockPrismaService.class_sections.findFirst.mockImplementation(
          ({ where }: { where: object }) =>
            Promise.resolve(sections.find((r) => matches(where, r)) ?? null),
        );
        mockPrismaService.student_enrollments.count.mockImplementation(
          ({ where }: { where: object }) =>
            Promise.resolve(learners.filter((r) => matches(where, r)).length),
        );

        await expect(
          Reflect.apply(service.getStudentCount, service, [
            ...ids,
            tenantWideScope,
          ]),
        ).rejects.toMatchObject({ name, message });
        expectNoPrismaCall(mockPrismaService);
      },
    );

    it('getStudentCount returns 0 for an empty class', async () => {
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      const count = await service.getStudentCount('cs1', 'tn1');
      expect(count).toBe(0);
    });
  });
});
