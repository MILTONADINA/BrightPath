import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { SecondaryService } from './secondary.service';
import { SecondaryPrefectService } from './secondary-prefect.service';
import { SecondaryUniversityService } from './secondary-university.service';
import { SecondaryCareerAssessmentService } from './secondary-career-assessment.service';
import { SecondaryCareerListService } from './secondary-career-list.service';
import { SecondarySubjectCombinationService } from './secondary-subject-combination.service';
import { PrismaService } from '../../prisma/prisma.service';

describe('SecondaryService', () => {
  let service: SecondaryService;
  const tenantId = 'tenant-1';
  const userId = 'user-1';
  const profileWithTenant = { id: userId, tenant_id: tenantId };

  const mockPrisma = {
    profiles: { findUnique: jest.fn() },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    subject_combinations: {
      findMany: jest.fn(),
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    prefect_board: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    prefect_duty_roster: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    university_applications: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    career_assessments: {
      findMany: jest.fn(),
      count: jest.fn(),
      create: jest.fn(),
    },
    $queryRaw: jest.fn(),
    student_subject_combinations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    academic_years: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn(), findMany: jest.fn() },
    students: { findFirst: jest.fn(), count: jest.fn() },
    guardians: { findFirst: jest.fn() },
    class_sections: { findMany: jest.fn() },
    // R5-18 IDOR guard resolves the caller's roles from user_roles; an empty
    // result means non-restricted (staff/internal) so tenant scoping is unchanged.
    user_roles: { findMany: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        SecondaryService,
        SecondaryPrefectService,
        SecondaryUniversityService,
        SecondaryCareerAssessmentService,
        SecondaryCareerListService,
        SecondarySubjectCombinationService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<SecondaryService>(SecondaryService);
    jest.clearAllMocks();
    // Default: caller is tenant-wide staff → R5-18 horizontal-IDOR guard and
    // the SEC-F8-SIB school guard admit it, so these facade tests exercise the
    // unchanged tenant-scoped reads.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    // R16-01: appointPrefect / createUniversityApplication / createCareerAssessment /
    // registerSubjectCombination now FK-guards the body student_id +
    // combination_id. Default both to an in-tenant row so the facade write tests
    // reach the create.
    mockPrisma.students.findFirst.mockResolvedValue({ id: 'stu-1' });
    mockPrisma.subject_combinations.findFirst.mockResolvedValue({
      id: 'comb-1',
    });
  });

  it('getFormStreams scopes to tenant via class_sections', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.staff.findMany.mockResolvedValue([
      {
        id: 'tch-1',
        users: { first_name: 'Amina', last_name: 'Njeri' },
      },
    ]);
    mockPrisma.class_sections.findMany.mockResolvedValue([
      {
        id: 'cs-1',
        tenant_id: tenantId,
        name: 'Form 4 East',
        academic_year_id: 'ay1',
        class_teacher_id: 'tch-1',
        capacity: 40,
        is_active: true,
        created_at: new Date(),
      },
    ]);
    const result = await service.getFormStreams(userId);
    expect(mockPrisma.class_sections.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: tenantId, is_active: true },
      }),
    );
    // INV-CONTRACT-004 + INV-TENANCY-001: the response name must come from
    // the real staff identity, and that lookup must carry the caller's tenant.
    expect(mockPrisma.staff.findMany).toHaveBeenCalledWith({
      where: {
        id: { in: ['tch-1'] },
        tenant_id: tenantId,
        deleted_at: null,
        users: { tenant_id: tenantId },
      },
      select: {
        id: true,
        users: { select: { first_name: true, last_name: true } },
      },
    });
    expect(result).toEqual([
      expect.objectContaining({
        id: 'cs-1',
        stream_name: 'Form 4 East',
        class_teacher_name: 'Amina Njeri',
      }),
    ]);
  });

  it('getFormStreams throws ForbiddenException without tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue({
      id: userId,
      tenant_id: null,
    });
    await expect(service.getFormStreams(userId)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('getFormStreams applies nullish fallbacks for null section columns', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.class_sections.findMany.mockResolvedValue([
      {
        id: 'cs-2',
        tenant_id: tenantId,
        name: 'Form 3 West',
        academic_year_id: null, // ?? ''
        class_teacher_id: null, // ?? undefined
        capacity: null, // ?? undefined
        is_active: true,
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    const result = await service.getFormStreams(userId);
    expect(result[0]).toMatchObject({
      id: 'cs-2',
      academic_year_id: '',
      stream_name: 'Form 3 West',
    });
    expect(result[0].class_teacher_id).toBeUndefined();
    expect(result[0].class_teacher_name).toBeNull();
    expect(result[0].max_capacity).toBeUndefined();
  });

  it('getSubjectCombinations scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.subject_combinations.findMany.mockResolvedValue([]);
    await service.getSubjectCombinations(userId);
    expect(mockPrisma.subject_combinations.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('getPrefectBoard scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.prefect_board.findMany.mockResolvedValue([]);
    await service.getPrefectBoard(userId);
    expect(mockPrisma.prefect_board.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('getUniversityApplications scopes to tenant', async () => {
    // SEC-F8 sibling: staff list needs a route-authorizing staff row.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.university_applications.findMany.mockResolvedValue([]);
    await service.getUniversityApplications(userId);
    expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('createSubjectCombination scopes to tenant', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.subject_combinations.create.mockResolvedValue({ id: 'sc1' });
    await service.createSubjectCombination(userId, {
      name: 'Science Track',
      subjects: ['phy', 'chem'],
    } as any);
    expect(mockPrisma.subject_combinations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('removePrefect deactivates the prefect record', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pb-1' });
    mockPrisma.prefect_board.update.mockResolvedValue({
      id: 'pb-1',
      is_active: false,
    });
    const result = await service.removePrefect(userId, 'pb-1');
    expect(result.is_active).toBe(false);
  });

  it('getCareerAssessments scopes to tenant', async () => {
    // SEC-F8: career reads/writes need a route-authorizing staff row.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_assessments.findMany.mockResolvedValue([]);
    await service.getCareerAssessments(userId, 'student-1');
    expect(mockPrisma.career_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
      }),
    );
  });

  it('threads route-authorized learner roles through the career ownership guard', async () => {
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    // An assigned NURSE row the route did not admit must not widen access.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'nurse', organization_id: null },
      { role: 'parent', organization_id: 'school-a' },
    ]);
    mockPrisma.students.findFirst.mockResolvedValue(null);
    mockPrisma.guardians.findFirst.mockResolvedValue(null);

    await expect(
      service.getCareerAssessments(userId, 'other-student', ['parent']),
    ).rejects.toThrow("You can only access your own children's data");
    // The ['parent'] route roles reached validateParentChildAccess: the self
    // check, then the guardian link for exactly that learner.
    expect(mockPrisma.guardians.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          user_id: userId,
          student_guardians: {
            some: expect.objectContaining({ student_id: 'other-student' }),
          },
        }),
      }),
    );
    expect(mockPrisma.career_assessments.findMany).not.toHaveBeenCalled();
  });

  it('retains career access for a staff role that authorized the route', async () => {
    // SEC-F8: career reads/writes need a route-authorizing staff row.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: null },
    ]);
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_assessments.findMany.mockResolvedValue([]);

    await expect(
      service.getCareerAssessments(userId, 'student-1', ['teacher']),
    ).resolves.toEqual([]);
  });

  it('listCareerAssessments delegates and scopes to tenant', async () => {
    // SEC-F8: career reads/writes need a route-authorizing staff row.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    mockPrisma.career_assessments.findMany.mockResolvedValue([{ id: 'ca-1' }]);

    const result = await service.listCareerAssessments(userId, 25);

    expect(result).toHaveLength(1);
    expect(mockPrisma.career_assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenant_id: tenantId }),
        take: 25,
      }),
    );
  });

  // SEC-F8-REV: school-scoped coverage beside the tenant-wide (NULL-org)
  // fixtures above — the same facade calls with a TEACHER@school-A row.
  describe('SEC-F8-REV school-scoped staff rows', () => {
    const teacherA = [{ role: 'teacher', organization_id: 'school-a' }];
    const SCHOOL_A = { organization_id: { in: ['school-a'] } };

    it('SEC-F8-REV listCareerAssessments carries the school-A predicate', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue(teacherA);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.career_assessments.findMany.mockResolvedValue([]);
      await service.listCareerAssessments(userId, 25);
      expect(
        mockPrisma.career_assessments.findMany.mock.calls[0][0].where.students,
      ).toEqual(SCHOOL_A);
    });

    it('SEC-F8-REV getCareerAssessments refuses a school-B learner for TEACHER@A', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue(teacherA);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.students.findFirst.mockResolvedValue({
        id: 'stu-b',
        organization_id: 'school-b',
      });
      await expect(
        service.getCareerAssessments(userId, 'stu-b', ['teacher']),
      ).rejects.toThrow(ForbiddenException);
      expect(mockPrisma.career_assessments.findMany).not.toHaveBeenCalled();
    });

    it('SEC-F8-REV getPrefectBoard carries the school-A predicate', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue(teacherA);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findMany.mockResolvedValue([]);
      await service.getPrefectBoard(userId);
      expect(
        mockPrisma.prefect_board.findMany.mock.calls[0][0].where.students,
      ).toEqual(SCHOOL_A);
    });

    it('SEC-F8-REV getUniversityApplications carries the school-A predicate', async () => {
      mockPrisma.user_roles.findMany.mockResolvedValue(teacherA);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);
      await service.getUniversityApplications(userId, undefined, undefined, [
        'teacher',
      ]);
      expect(
        mockPrisma.university_applications.findMany.mock.calls[0][0].where
          .students,
      ).toEqual(SCHOOL_A);
    });
  });

  it('getCareerStats delegates and returns tenant-scoped counselor stats', async () => {
    // SEC-F8: career reads/writes need a route-authorizing staff row.
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: null },
    ]);
    mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
    // Full-set DB aggregates: total-sessions count (no follow_up_date filter),
    // pending-reviews count (with one), and a COUNT(DISTINCT student_id) raw.
    mockPrisma.career_assessments.count.mockImplementation(
      ({ where }: { where: any }) =>
        Promise.resolve('follow_up_date' in where ? 1 : 2),
    );
    mockPrisma.$queryRaw.mockResolvedValue([{ students_counseled: 1n }]);
    mockPrisma.students.count.mockResolvedValue(7);

    const result = await service.getCareerStats(userId);

    expect(result).toEqual(
      expect.objectContaining({
        totalSessions: 2,
        studentsCounseled: 1,
        assessmentsDone: 2,
        pendingReviews: 1,
        totalForm4Students: 7,
      }),
    );
    expect(mockPrisma.career_assessments.count).toHaveBeenCalledWith({
      where: { tenant_id: tenantId },
    });
    // Distinct-student count runs DB-side; no capped findMany fires.
    expect(mockPrisma.career_assessments.findMany).not.toHaveBeenCalled();
    expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(1);
  });

  // ====================================================================
  // Subject Combinations — additional coverage
  // ====================================================================

  describe('createSubjectCombination', () => {
    it('maps all DTO fields into the create payload', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.create.mockResolvedValue({ id: 'sc-1' });

      const dto = {
        combination_code: 'SCI-A',
        combination_name: 'Science Track A',
        stream: 'Science',
        subjects: ['physics', 'chemistry', 'biology'],
        requirements: 'B+ in KCPE Science',
        career_paths: 'Medicine, Engineering',
        max_capacity: 40,
      };

      await service.createSubjectCombination(userId, dto as any);

      expect(mockPrisma.subject_combinations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          combination_code: 'SCI-A',
          combination_name: 'Science Track A',
          stream: 'Science',
          subjects: ['physics', 'chemistry', 'biology'],
          requirements: 'B+ in KCPE Science',
          career_paths: 'Medicine, Engineering',
          max_capacity: 40,
        }),
      });
    });

    it('defaults optional fields to null', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.create.mockResolvedValue({ id: 'sc-2' });

      const dto = {
        combination_code: 'ART-A',
        combination_name: 'Arts Track',
        subjects: ['history', 'geography'],
      };

      await service.createSubjectCombination(userId, dto as any);

      expect(mockPrisma.subject_combinations.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          stream: null,
          requirements: null,
          career_paths: null,
          max_capacity: null,
        }),
      });
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.createSubjectCombination(userId, {
          combination_code: 'X',
          combination_name: 'X',
          subjects: [],
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getSubjectCombinations', () => {
    it('orders by combination_name ascending and takes 100', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.findMany.mockResolvedValue([]);

      await service.getSubjectCombinations(userId);

      expect(mockPrisma.subject_combinations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          orderBy: { combination_name: 'asc' },
          take: 100,
        }),
      );
    });

    /**
     * The portal's "Total Students" tile and each combination card read
     * `student_count`. It is neither a column on subject_combinations
     * (baseline migration.sql has no such column, and applied-ddl.sql never
     * adds one) nor anything this method returned — so every school saw 0
     * students on every combination, which reads as "nobody has chosen this"
     * rather than "we never counted".
     */
    it('REGRESSION: returns the real active-enrolment count per combination', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.findMany.mockResolvedValue([
        {
          id: 'sc-1',
          combination_name: 'Sciences',
          _count: { student_subject_combinations: 37 },
        },
      ]);

      const rows = (await service.getSubjectCombinations(userId)) as Array<
        Record<string, unknown>
      >;

      expect(rows[0].student_count).toBe(37);
      // The raw Prisma aggregate is not leaked onto the wire shape.
      expect(rows[0]._count).toBeUndefined();
      expect(rows[0].combination_name).toBe('Sciences');
    });

    /**
     * A row survives a combination CHANGE (`change_reason` exists for exactly
     * that), so an unfiltered count would keep charging a leaver against the
     * combination's max_capacity.
     */
    it('counts only CURRENT members, not historical rows', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.subject_combinations.findMany.mockResolvedValue([]);

      await service.getSubjectCombinations(userId);

      expect(mockPrisma.subject_combinations.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          include: {
            _count: {
              select: {
                student_subject_combinations: { where: { status: 'active' } },
              },
            },
          },
        }),
      );
    });
  });

  // ====================================================================
  // Prefect Board — additional coverage
  // ====================================================================

  describe('appointPrefect', () => {
    it('creates a prefect with active academic year', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.prefect_board.create.mockResolvedValue({ id: 'pb-1' });

      const dto = {
        student_id: 'stu-1',
        position: 'Head Prefect',
        appointment_date: '2026-01-15',
      };
      const result = await service.appointPrefect(userId, dto as any);

      expect(result.id).toBe('pb-1');
      expect(mockPrisma.prefect_board.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          student_id: 'stu-1',
          position: 'Head Prefect',
          academic_year_id: 'ay-1',
          is_active: true,
        }),
      });
    });

    it('throws NotFoundException when no active academic year exists', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue(null);

      await expect(
        service.appointPrefect(userId, {
          student_id: 'stu-1',
          position: 'Head Prefect',
        } as any),
      ).rejects.toThrow('No active academic year found');
    });

    it('throws ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.appointPrefect(userId, {
          student_id: 's1',
          position: 'P',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('uses current date when no appointment_date provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.prefect_board.create.mockResolvedValue({ id: 'pb-2' });

      await service.appointPrefect(userId, {
        student_id: 'stu-1',
        position: 'Deputy',
      } as any);

      const callArgs = mockPrisma.prefect_board.create.mock.calls[0][0];
      expect(callArgs.data.appointed_date).toBeInstanceOf(Date);
    });
  });

  describe('removePrefect', () => {
    it('sets is_active to false and sets end_date', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pb-1' });
      mockPrisma.prefect_board.update.mockResolvedValue({
        id: 'pb-1',
        is_active: false,
      });

      const result = await service.removePrefect(userId, 'pb-1');

      expect(result.is_active).toBe(false);
      expect(mockPrisma.prefect_board.update).toHaveBeenCalledWith({
        where: { id: 'pb-1', tenant_id: tenantId },
        data: expect.objectContaining({
          is_active: false,
          end_date: expect.any(Date),
        }),
      });
    });
  });

  describe('getPrefectDutyRoster', () => {
    it('scopes to tenant and orders by duty_date desc', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_duty_roster.findMany.mockResolvedValue([]);

      await service.getPrefectDutyRoster(userId);

      expect(mockPrisma.prefect_duty_roster.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId },
          orderBy: { duty_date: 'desc' },
          take: 100,
        }),
      );
    });

    it('throws ForbiddenException without tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getPrefectDutyRoster(userId)).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('assignPrefectDuty', () => {
    it('creates a duty assignment scoped to tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      // assertPrefectInTenant reads prefect_board.findFirst — mock it locally so
      // the test is order-independent (clearAllMocks keeps implementations, so
      // relying on a sibling test to seed it made this flaky).
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pb-1' });
      mockPrisma.prefect_duty_roster.findFirst.mockResolvedValue(null);
      mockPrisma.prefect_duty_roster.create.mockResolvedValue({ id: 'duty-1' });

      const dto = {
        prefect_id: 'pb-1',
        duty_date: '2026-02-01',
        duty: 'Assembly',
        shift: 'Morning',
        notes: 'Main Hall',
      };
      await service.assignPrefectDuty(userId, dto as any);

      expect(mockPrisma.prefect_duty_roster.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          prefect_id: 'pb-1',
          duty_type: 'Assembly',
          time_slot: 'Morning',
          // notes now lands in the real `notes` column (was misfiled to location).
          notes: 'Main Hall',
        }),
      });
    });

    it('defaults shift and notes to null when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.prefect_board.findFirst.mockResolvedValue({ id: 'pb-1' });
      mockPrisma.prefect_duty_roster.findFirst.mockResolvedValue(null);
      mockPrisma.prefect_duty_roster.create.mockResolvedValue({ id: 'duty-2' });

      await service.assignPrefectDuty(userId, {
        prefect_id: 'pb-1',
        duty_date: '2026-02-01',
        duty: 'Gate',
      } as any);

      expect(mockPrisma.prefect_duty_roster.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ time_slot: null, notes: null }),
      });
    });
  });

  // ====================================================================
  // University Applications — additional coverage
  // ====================================================================

  describe('getUniversityApplications', () => {
    it('filters by studentId when provided', async () => {
      // SEC-F8 sibling: staff list needs a route-authorizing staff row.
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId, 'stu-1');

      expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            student_id: 'stu-1',
          }),
        }),
      );
    });

    it('filters by status when not "All"', async () => {
      // SEC-F8 sibling: staff list needs a route-authorizing staff row.
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId, undefined, 'accepted');

      expect(mockPrisma.university_applications.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'accepted' }),
        }),
      );
    });

    it('does not add status filter when status is "All"', async () => {
      // SEC-F8 sibling: staff list needs a route-authorizing staff row.
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findMany.mockResolvedValue([]);

      await service.getUniversityApplications(userId, undefined, 'All');

      const callWhere =
        mockPrisma.university_applications.findMany.mock.calls[0][0].where;
      expect(callWhere.status).toBeUndefined();
    });
  });

  describe('createUniversityApplication', () => {
    it('creates application with counselor when staff exists', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-1',
      });

      await service.createUniversityApplication(userId, {
        university_name: 'University of Nairobi',
        course: 'Medicine',
        student_id: 'stu-1',
        status: 'pending',
      } as any);

      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          university_name: 'University of Nairobi',
          program_applied: 'Medicine',
          student_id: 'stu-1',
          counselor_id: 'staff-1',
        }),
      });
    });

    it('defaults course to "General" and student_id to userId when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.staff.findFirst.mockResolvedValue(null);
      mockPrisma.university_applications.create.mockResolvedValue({
        id: 'ua-2',
      });

      await service.createUniversityApplication(userId, {
        university_name: 'Kenyatta University',
      } as any);

      expect(mockPrisma.university_applications.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          program_applied: 'General',
          student_id: userId,
          counselor_id: null,
        }),
      });
    });
  });

  describe('updateUniversityApplication', () => {
    it('updates status and notes', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.university_applications.findFirst.mockResolvedValue({
        id: 'ua-1',
      });
      mockPrisma.university_applications.update.mockResolvedValue({
        id: 'ua-1',
        status: 'accepted',
      });

      const result = await service.updateUniversityApplication(userId, 'ua-1', {
        status: 'accepted',
        notes: 'Congratulations!',
      } as any);

      expect(result.status).toBe('accepted');
      expect(mockPrisma.university_applications.update).toHaveBeenCalledWith({
        where: { id: 'ua-1', tenant_id: 'tenant-1' },
        data: { status: 'accepted', notes: 'Congratulations!' },
      });
    });

    it('throws ForbiddenException without tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.updateUniversityApplication(userId, 'ua-1', {
          status: 'rejected',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ====================================================================
  // Career Assessments — additional coverage
  // ====================================================================

  describe('createCareerAssessment', () => {
    it('creates assessment with parsed results and recommendations', async () => {
      // SEC-F8: career reads/writes need a route-authorizing staff row.
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-1' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'aptitude',
        results: '{"score":85}',
        recommendations: 'Engineering',
        assessment_date: '2026-03-01',
      } as any);

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          tenant_id: tenantId,
          student_id: 'stu-1',
          assessment_type: 'aptitude',
          results: { score: 85 },
          recommended_careers: ['Engineering'],
        }),
      });
    });

    it('defaults results to {} and recommendations to [] when not provided', async () => {
      // SEC-F8: career reads/writes need a route-authorizing staff row.
      mockPrisma.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: null },
      ]);
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.career_assessments.create.mockResolvedValue({ id: 'ca-2' });

      await service.createCareerAssessment(userId, {
        student_id: 'stu-1',
        assessment_type: 'interest',
      } as any);

      expect(mockPrisma.career_assessments.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          results: {},
          recommended_careers: [],
        }),
      });
    });
  });

  // ====================================================================
  // Student Subject Registrations (Course Registration)
  // ====================================================================

  describe('getStudentSubjectRegistrations', () => {
    it('scopes to tenant and uses provided studentId', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findMany.mockResolvedValue([]);

      await service.getStudentSubjectRegistrations(userId, 'stu-1');

      expect(
        mockPrisma.student_subject_combinations.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, student_id: 'stu-1' },
        }),
      );
    });

    it('resolves an omitted studentId from the profile to students.id', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findMany.mockResolvedValue([]);

      await service.getStudentSubjectRegistrations(userId);

      expect(
        mockPrisma.student_subject_combinations.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: tenantId, student_id: 'stu-1' },
        }),
      );
    });
  });

  describe('registerSubjectCombination', () => {
    it('registers successfully when no existing registration', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.academic_years.findFirst.mockResolvedValue({ id: 'ay-1' });
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'ssc-1',
      });

      const result = await service.registerSubjectCombination(userId, {
        combination_id: 'combo-1',
        student_id: 'stu-1',
      } as any);

      expect(result.id).toBe('ssc-1');
      expect(
        mockPrisma.student_subject_combinations.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: tenantId,
            student_id: 'stu-1',
            combination_id: 'combo-1',
            academic_year_id: 'ay-1',
            status: 'active',
          }),
        }),
      );
    });

    it('throws ConflictException when already registered', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'existing-1',
      });

      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'combo-1',
        } as any),
      ).rejects.toThrow('Student is already registered for this combination');
    });

    it('uses (and validates in-tenant) a provided academic_year_id instead of the active-year lookup', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);
      mockPrisma.academic_years.findFirst.mockResolvedValue({
        id: 'custom-ay',
      });
      mockPrisma.student_subject_combinations.create.mockResolvedValue({
        id: 'ssc-2',
      });

      await service.registerSubjectCombination(userId, {
        combination_id: 'combo-1',
        academic_year_id: 'custom-ay',
      } as any);

      // R55: a provided academic_year_id is validated in-tenant (by id), not
      // resolved via the active-year lookup, then written.
      expect(mockPrisma.academic_years.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ id: 'custom-ay' }),
        }),
      );
      expect(
        mockPrisma.student_subject_combinations.create,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ academic_year_id: 'custom-ay' }),
        }),
      );
    });
  });

  describe('withdrawSubjectCombination', () => {
    it('withdraws an existing registration', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-1',
        tenant_id: tenantId,
      });
      mockPrisma.student_subject_combinations.update.mockResolvedValue({
        id: 'reg-1',
        status: 'withdrawn',
      });

      const result = await service.withdrawSubjectCombination(userId, {
        registration_id: 'reg-1',
        reason: 'Changed mind',
      } as any);

      expect(result.status).toBe('withdrawn');
      expect(
        mockPrisma.student_subject_combinations.update,
      ).toHaveBeenCalledWith({
        where: { id: 'reg-1' },
        data: expect.objectContaining({
          status: 'withdrawn',
          change_reason: 'Changed mind',
        }),
      });
    });

    it('throws NotFoundException when registration does not exist', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue(null);

      await expect(
        service.withdrawSubjectCombination(userId, {
          registration_id: 'nonexistent',
        } as any),
      ).rejects.toThrow('Registration not found');
    });

    it('defaults reason to "Withdrawn by user" when not provided', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      mockPrisma.student_subject_combinations.findFirst.mockResolvedValue({
        id: 'reg-2',
        tenant_id: tenantId,
      });
      mockPrisma.student_subject_combinations.update.mockResolvedValue({
        id: 'reg-2',
        status: 'withdrawn',
      });

      await service.withdrawSubjectCombination(userId, {
        registration_id: 'reg-2',
      } as any);

      expect(
        mockPrisma.student_subject_combinations.update,
      ).toHaveBeenCalledWith({
        where: { id: 'reg-2' },
        data: expect.objectContaining({ change_reason: 'Withdrawn by user' }),
      });
    });
  });

  // ====================================================================
  // Stubbed methods — getFormRankings
  // ====================================================================

  describe('getFormRankings', () => {
    it('returns an empty array (no ranking table) but validates tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue(profileWithTenant);
      const result = await service.getFormRankings('user-1', 4, 'A', 1, 'ay-1');
      expect(result).toEqual([]);
    });

    it('throws ForbiddenException without tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: 'user-1',
        tenant_id: null,
      });
      await expect(
        service.getFormRankings('user-1', 4, 'A', 1, 'ay-1'),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // =========================================================================
  // Additional coverage: error paths and edge cases
  // =========================================================================

  describe('getCareerAssessments — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(service.getCareerAssessments(userId, 's1')).rejects.toThrow(
        ForbiddenException,
      );
    });
  });

  describe('createCareerAssessment — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.createCareerAssessment(userId, { student_id: 's1' } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('getStudentSubjectRegistrations — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.getStudentSubjectRegistrations(userId),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('registerSubjectCombination — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.registerSubjectCombination(userId, {
          combination_id: 'c1',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('withdrawSubjectCombination — no tenant', () => {
    it('should throw ForbiddenException when profile has no tenant', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({
        id: userId,
        tenant_id: null,
      });
      await expect(
        service.withdrawSubjectCombination(userId, {
          registration_id: 'r1',
        } as any),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  // ── Coverage: all 6 no-tenant paths ──
  describe('getSubjectCombinations — no tenant (line 45)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.getSubjectCombinations('user-1')).rejects.toThrow();
    });
  });

  describe('getPrefectBoard — no tenant (line 85)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.getPrefectBoard('user-1')).rejects.toThrow();
    });
  });

  describe('removePrefect — no tenant (line 127)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(service.removePrefect('user-1', 'p1')).rejects.toThrow();
    });
  });

  describe('assignPrefectDuty — no tenant (line 152)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.assignPrefectDuty('user-1', {} as any),
      ).rejects.toThrow();
    });
  });

  describe('getUniversityApplications — no tenant (line 178)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.getUniversityApplications('user-1'),
      ).rejects.toThrow();
    });
  });

  describe('createUniversityApplication — no tenant (line 203)', () => {
    it('should throw ForbiddenException', async () => {
      mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: null });
      await expect(
        service.createUniversityApplication('user-1', {} as any),
      ).rejects.toThrow();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('createSubjectCombination without a caller tenant is refused (Tenant not found)', async () => {
    const error = await Promise.resolve()
      .then(() => service.createSubjectCombination())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({ message: 'Tenant not found' });
    expect(mockPrisma.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: undefined } }],
    ]);
  });

  it('appointPrefect without a caller tenant is refused (Tenant not found)', async () => {
    const error = await Promise.resolve()
      .then(() => service.appointPrefect())
      .then(
        () => undefined,
        (e: unknown) => e,
      );
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(error).toMatchObject({ message: 'Tenant not found' });
    expect(mockPrisma.profiles.findUnique.mock.calls).toEqual([
      [{ where: { id: undefined } }],
    ]);
  });
});
