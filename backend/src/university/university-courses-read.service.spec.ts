import { Test, TestingModule } from '@nestjs/testing';
import { UniversityCoursesReadService } from './university-courses-read.service';
import { PrismaService } from '../prisma/prisma.service';
import { universityTestContext } from './university-test-context.spec-helper';

describe('UniversityCoursesReadService', () => {
  let service: UniversityCoursesReadService;

  const mockPrismaService = {
    profiles: { findUnique: jest.fn() },
    // Feature 62 FR-015: the tenant has ONE operational leaf ('org-1'); a
    // leaf-scoped caller resolves exactly the leaves it was granted.
    organizations: {
      findMany: jest.fn(
        async ({ where }: { where: { id?: { in: string[] } } }) =>
          (where.id?.in ?? ['org-1']).map((id) => ({ id })),
      ),
    },
    course_offerings: { findMany: jest.fn(), count: jest.fn() },
    course_enrollments: { findMany: jest.fn() },
    $queryRaw: jest.fn(),
  };

  const USER = 'user-1';
  const TENANT = 'tenant-1';
  const context = universityTestContext(TENANT, USER);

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
    mockPrismaService.course_offerings.count.mockResolvedValue(0);
    mockPrismaService.$queryRaw.mockResolvedValue([
      {
        total_offerings: 0,
        total_credits: 0,
        total_enrolled: 0,
        total_capacity: 0,
      },
    ]);
  });

  afterEach(() => jest.clearAllMocks());

  describe('listCourseOfferings', () => {
    it('returns tenant-scoped offerings with filters applied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_offerings.findMany.mockResolvedValue([
        {
          id: 'off-1',
          academic_year_id: 'ay-1',
          semester: 2,
          max_enrollment: 40,
          current_enrollment: 31,
          venue: 'A1',
          schedule_details: 'Mon 09:00',
          is_active: true,
          courses: {
            id: 'course-1',
            course_code: 'BIO201',
            course_name: 'Cell Biology',
            credit_hours: 4,
          },
          staff: {
            id: 'staff-1',
            users: { first_name: 'Ama', last_name: 'Mensah' },
          },
        },
      ]);
      mockPrismaService.course_offerings.count.mockResolvedValue(1);
      mockPrismaService.$queryRaw.mockResolvedValue([
        {
          total_offerings: 1,
          total_credits: 4,
          total_enrolled: 31,
          total_capacity: 40,
        },
      ]);

      const result = await service.listCourseOfferings(context, {
        academicYearId: 'ay-1',
        semester: 2,
      });

      expect(result).toEqual(
        expect.objectContaining({
          data: [
            expect.objectContaining({
              id: 'off-1',
              course: expect.objectContaining({ credit_hours: 4 }),
              lecturer: { id: 'staff-1', display_name: 'Ama Mensah' },
            }),
          ],
          summary: {
            totalOfferings: 1,
            totalCredits: 4,
            totalEnrolled: 31,
            totalCapacity: 40,
          },
        }),
      );
      expect(mockPrismaService.course_offerings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            academic_year_id: 'ay-1',
            semester: 2,
          }),
        }),
      );
    });

    it('uses the guard snapshot without re-reading a mutable profile tenant', async () => {
      mockPrismaService.course_offerings.findMany.mockResolvedValue([]);
      await service.listCourseOfferings(context, {});
      expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('omits filter clauses when no filters are supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_offerings.findMany.mockResolvedValue([]);
      await service.listCourseOfferings(context, {});
      expect(mockPrismaService.course_offerings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
        }),
      );
    });

    it('keeps row 101 reachable with stable bounded pagination', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_offerings.findMany.mockResolvedValue([]);
      mockPrismaService.course_offerings.count.mockResolvedValue(101);

      const result = await service.listCourseOfferings(context, {
        page: 2,
        limit: 100,
      });

      expect(mockPrismaService.course_offerings.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
          skip: 100,
          take: 100,
        }),
      );
      expect(result.meta).toEqual({
        total: 101,
        page: 2,
        limit: 100,
        hasMore: false,
      });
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

      const result = await service.listCourseRegistrations(context, {
        studentId: 'stu-1',
      });

      expect(result).toEqual([{ id: 'reg-1' }]);
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            student_id: 'stu-1',
          }),
        }),
      );
    });

    it('pairs lecturer ownership with both student and course organization', async () => {
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([]);
      await service.listCourseRegistrations(
        universityTestContext(TENANT, USER, 'lecturer', 'org-a'),
        {},
      );
      const { where } =
        mockPrismaService.course_enrollments.findMany.mock.calls[0][0];
      expect(where.students).toEqual({
        tenant_id: TENANT,
        organization_id: { in: ['org-a'] },
      });
      expect(where.course_sections).toEqual(
        expect.objectContaining({
          tenant_id: TENANT,
          instructor_id: USER,
          university_courses: expect.objectContaining({
            academic_departments: expect.objectContaining({
              faculties: {
                tenant_id: TENANT,
                organization_id: { in: ['org-a'] },
              },
            }),
          }),
        }),
      );
      expect(mockPrismaService.profiles.findUnique).not.toHaveBeenCalled();
    });

    it('filters by section when enrollmentId is supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([]);
      await service.listCourseRegistrations(context, {
        enrollmentId: 'enr-9',
      });
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            section_id: 'enr-9',
          }),
        }),
      );
    });

    it('omits filter clauses when no filters are supplied', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: TENANT,
      });
      mockPrismaService.course_enrollments.findMany.mockResolvedValue([]);
      await service.listCourseRegistrations(context, {});
      expect(
        mockPrismaService.course_enrollments.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: TENANT }),
        }),
      );
    });
  });
});
