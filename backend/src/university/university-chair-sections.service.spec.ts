import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, BadRequestException } from '@nestjs/common';
import { UniversityChairSectionsService } from './university-chair-sections.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UniversityChairSectionsService', () => {
  let service: UniversityChairSectionsService;

  const mockPrismaService = {
    profiles: { findUnique: jest.fn(), findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    user_roles: { findFirst: jest.fn() },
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

      const result = await service.createSection(USER, dto);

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

    it('throws BadRequest when caller has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.createSection(USER, dto)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(mockPrismaService.course_sections.create).not.toHaveBeenCalled();
    });

    it('throws NotFound when the course is not in the caller tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.university_courses.findFirst.mockResolvedValue(null);

      await expect(service.createSection(USER, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );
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

      await expect(service.createSection(USER, dto)).rejects.toBeInstanceOf(
        NotFoundException,
      );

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
      mockPrismaService.course_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
      });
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

      const result = await service.updateSection(USER, 'sec-1', {
        instructor_id: 'inst-1',
      });

      expect(result.instructor_id).toBe('inst-1');
      expect(mockPrismaService.course_sections.findFirst).toHaveBeenCalledWith({
        where: { id: 'sec-1', tenant_id: TENANT },
        select: { id: true },
      });
    });

    it('throws NotFound when section belongs to another tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(USER, 'sec-x', { instructor_id: 'inst-1' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });

    it('rejects a foreign-tenant instructor_id and never updates (R35-01)', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
      });
      // Instructor UUID resolves to a row outside the caller tenant.
      mockPrismaService.staff.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(USER, 'sec-1', {
          instructor_id: 'foreign-user',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);

      expect(mockPrismaService.staff.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'foreign-user',
          tenant_id: TENANT,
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
      mockPrismaService.course_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
      });
      mockPrismaService.course_sections.update.mockResolvedValue({
        id: 'sec-1',
        status: 'closed',
      });

      const result = await service.updateSection(USER, 'sec-1', {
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
      mockPrismaService.course_sections.findFirst.mockResolvedValue({
        id: 'sec-1',
      });
      mockPrismaService.staff.findFirst.mockResolvedValue({
        id: 'staff-parent',
      });
      mockPrismaService.user_roles.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSection(USER, 'sec-1', { instructor_id: 'parent-user' }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.course_sections.update).not.toHaveBeenCalled();
    });
  });
});
