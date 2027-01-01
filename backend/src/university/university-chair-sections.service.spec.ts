import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityChairSectionsService', () => {
  let service: UniversityChairSectionsService;

  const mockPrismaService = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    user_roles: { findFirst: jest.fn() },
    academic_departments: { findMany: jest.fn() },
    university_courses: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    course_sections: {
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
    },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const ADMIN_CONTEXT = universityTestContext(TENANT, USER);
  const CHAIR_CONTEXT = universityTestContext(TENANT, USER, 'department_chair');
  const sectionIn = (organizationId = 'school-a') => ({
    id: 'sec-1',
    university_courses: {
      academic_departments: { faculties: { organization_id: organizationId } },
    },
  });

  const dto = {
    courseId: '00000000-0000-0000-0000-000000000001',
    sectionNumber: 'A',
    semester: 'Fall 2026',
    academicYearId: '00000000-0000-0000-0000-000000000002',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityChairSectionsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UniversityChairSectionsService>(
      UniversityChairSectionsService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('createSection', () => {
    it('rejects a sibling-department course for a department chair', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.academic_departments.findMany.mockResolvedValue([
        { id: 'dept-own-tagged' },
      ]);
      mockPrismaService.university_courses.findFirst.mockResolvedValue(null);

      await expect(
        service.createSection(CHAIR_CONTEXT, dto),
      ).rejects.toBeInstanceOf(NotFoundException);

      const departments =
        mockPrismaService.academic_departments.findMany.mock.results[0].value;
      await expect(departments).resolves.toHaveLength(1);
      expect(
        mockPrismaService.university_courses.findFirst,
      ).toHaveBeenCalledWith({
        where: {
          id: dto.courseId,
          tenant_id: TENANT,
          department_id: { in: ['dept-own-tagged'] },
          retired_at: null,
        },
        select: { id: true },
      });
      expect(mockPrismaService.course_sections.create).not.toHaveBeenCalled();
    });

    it('preserves creation for a course in the chair assigned department', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.academic_departments.findMany.mockResolvedValue([
        { id: 'dept-own-tagged' },
      ]);
      mockPrismaService.university_courses.findFirst.mockResolvedValue({
        id: dto.courseId,
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: dto.academicYearId,
      });
      mockPrismaService.course_sections.create.mockResolvedValue({
        id: 'section-own-tagged',
      });

      const result = await service.createSection(CHAIR_CONTEXT, dto);

      expect(result).toEqual({ id: 'section-own-tagged' });
    });

    it('creates a section stamped with the caller-resolved tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.university_courses.findFirst.mockResolvedValue({
        id: dto.courseId,
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: dto.academicYearId,
      });
      mockPrismaService.course_sections.create.mockResolvedValue({
        id: 'sec-1',
      });

      const result = await service.createSection(ADMIN_CONTEXT, dto);

      expect(result).toEqual({ id: 'sec-1' });
      expect(mockPrismaService.course_sections.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: TENANT,
          course_id: dto.courseId,
          section_number: 'A',
          status: 'open',
        }),
      });
    });

    it('does not re-read a mutable profile tenant after authorization', async () => {
      mockPrismaService.university_courses.findFirst.mockResolvedValue(null);
      await expect(
        service.createSection(ADMIN_CONTEXT, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('throws NotFound when the course is not in the caller tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.university_courses.findFirst.mockResolvedValue(null);

      await expect(
        service.createSection(ADMIN_CONTEXT, dto),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.course_sections.create).not.toHaveBeenCalled();
    });

    it('rejects a foreign-tenant academic_year_id and never creates', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.university_courses.findFirst.mockResolvedValue({
        id: dto.courseId,
      });
      // Academic year UUID resolves to a row outside the caller tenant.
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.createSection(ADMIN_CONTEXT, dto),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: dto.academicYearId, tenant_id: TENANT },
        select: { id: true },
      });
      expect(mockPrismaService.course_sections.create).not.toHaveBeenCalled();
    });
  });

  describe('updateSection', () => {
    it('updates only an in-tenant section (guards IDOR)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(
        sectionIn(),
      );
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'staff-inst-1',
      });
      mockPrismaService.user_roles.findFirst.mockResolvedValue({
        id: 'role-1',
      });
      mockPrismaService.course_sections.update.mockResolvedValue({
        id: 'sec-1',
        instructor_id: 'inst-1',
      });

      const result = await service.updateSection(ADMIN_CONTEXT, 'sec-1', {
        instructor_id: 'inst-1',
      });

      expect(result.instructor_id).toBe('inst-1');
      // The write carries the tenant predicate itself (INV-TENANCY-001).
      expect(mockPrismaService.course_sections.update).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'sec-1', tenant_id: TENANT } }),
      );
      expect(mockPrismaService.course_sections.findFirst).toHaveBeenCalledWith({
        where: { id: 'sec-1', tenant_id: TENANT },
        select: {
          id: true,
          university_courses: {
            select: {
              academic_departments: {
                select: { faculties: { select: { organization_id: true } } },
              },
            },
          },
        },
      });
      expect(mockPrismaService.user_roles.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          user_id: 'inst-1',
          tenant_id: TENANT,
          OR: [{ organization_id: 'school-a' }, { organization_id: null }],
        }),
        select: { id: true },
      });
    });

    it('throws NotFound when section belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(ADMIN_CONTEXT, 'sec-x', {
          instructor_id: 'inst-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });

    it('rejects a foreign-tenant instructor_id and never updates (R35-01)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(
        sectionIn(),
      );
      // Instructor UUID resolves to a row outside the caller tenant.
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(ADMIN_CONTEXT, 'sec-1', {
          instructor_id: 'foreign-user',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'foreign-user',
          tenant_id: TENANT,
          organization_id: 'school-a',
          deleted_at: null,
          employment_status: { in: ['active', 'probation', 'on_leave'] },
        },
        select: { id: true },
      });
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });

    it('skips the instructor check when instructor_id is omitted (unassign/other fields)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(
        sectionIn(),
      );
      mockPrismaService.course_sections.update.mockResolvedValue({
        id: 'sec-1',
        status: 'closed',
      });

      const result = await service.updateSection(ADMIN_CONTEXT, 'sec-1', {
        status: 'closed',
      });

      expect(result.status).toBe('closed');
      expect(mockPrismaService.staff.findFirst).not.toHaveBeenCalled();
      expect(mockPrismaService.course_sections.update).toHaveBeenCalled();
    });

    it('rejects a live non-teaching staff profile as instructor', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(
        sectionIn(),
      );
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'staff-parent',
      });
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(ADMIN_CONTEXT, 'sec-1', {
          instructor_id: 'parent-user',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });

    it('rejects a same-tenant instructor from another school', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(
        sectionIn('school-a'),
      );
      // The staff reader applies school-a; a staff member filed in school-b
      // therefore resolves to null even though their tenant matches.
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(ADMIN_CONTEXT, 'sec-1', {
          instructor_id: 'school-b-lecturer',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: expect.objectContaining({
          user_id: 'school-b-lecturer',
          tenant_id: TENANT,
          organization_id: 'school-a',
        }),
        select: { id: true },
      });
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });
  });
});
