import { Test, TestingModule } from '@nestjs/testing';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { PrismaService } from '../prisma/prisma.service';

describe('UniversityCoursesReadService', () => {
  let service: UniversityCoursesReadService;

  const mockPrismaService = {
    profiles: { findUnique: jest.fn() },
    course_offerings: { findMany: jest.fn() },
    course_enrollments: { findMany: jest.fn() },
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        UniversityCoursesReadService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<UniversityCoursesReadService>(
      UniversityCoursesReadService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  describe('listCourseOfferings', () => {
    it('returns tenant-scoped offerings with filters applied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_offerings.findMany.mockResolvedValue([
        { id: 'off-1' },
      ]);

      const result = await service.listCourseOfferings(USER, {
        academicYearId: 'ay-1',
        semester: 2,
      });

      expect(result).toEqual([{ id: 'off-1' }]);
      expect(mockPrismaService.course_offerings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            academic_year_id: 'ay-1',
            semester: 2,
          },
        }),
      );
    });

    it('returns [] and never queries when caller has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      const result = await service.listCourseOfferings(USER, {});

      expect(result).toEqual([]);
      expect(
        mockPrismaService.course_offerings.findMany,
      ).not.toHaveBeenCalled();
    });

    it('treats a profile with a null tenant_id as no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });
      const result = await service.listCourseOfferings(USER, {});
      expect(result).toEqual([]);
    });

    it('omits filter clauses when no filters are supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_offerings.findMany.mockResolvedValue([]);
      await service.listCourseOfferings(USER, {});
      expect(mockPrismaService.course_offerings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: TENANT } }),
      );
    });
  });

  describe('listCourseRegistrations', () => {
    it('scopes registrations to the resolved tenant and student', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([
        { id: 'reg-1' },
      ]);

      const result = await service.listCourseRegistrations(USER, {
        studentId: 'stu-1',
      });

      expect(result).toEqual([{ id: 'reg-1' }]);
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, student_id: 'stu-1' },
        }),
      );
    });

    it('returns [] when caller has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      const result = await service.listCourseRegistrations(USER, {
        studentId: 'stu-1',
      });

      expect(result).toEqual([]);
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).not.toHaveBeenCalled();
    });

    it('filters by section when enrollmentId is supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([]);
      await service.listCourseRegistrations(USER, { enrollmentId: 'enr-9' });
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, section_id: 'enr-9' },
        }),
      );
    });

    it('omits filter clauses when no filters are supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([]);
      await service.listCourseRegistrations(USER, {});
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: TENANT } }),
      );
    });
  });
});
