import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GradesTeacherStatsController } from './grades-teacher-stats.controller';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { APP_ROLES, AppRole } from '../auth/app-roles';

describe('GradesTeacherStatsController', () => {
  let controller: GradesTeacherStatsController;

  const mockStats = { getAssessmentStats: jest.fn() };
  const mockPerf = { getClassPerformance: jest.fn() };
  const mockResolver = {
    isSameStaff: jest.fn(),
    assertCrossTeacherScope: jest.fn(),
  };

  const makeReq = (
    tenantId?: string,
    userTenant?: string,
    userRoles: AppRole[] = [APP_ROLES.ADMIN],
    sub = 'user-1',
  ): AuthenticatedRequest =>
    ({
      user: { sub, tenant_id: userTenant },
      tenantId,
      userRoles,
    }) as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesTeacherStatsController],
      providers: [
        { provide: GradesTeacherStatsService, useValue: mockStats },
        { provide: GradesTeacherPerformanceService, useValue: mockPerf },
        { provide: GradesTeacherResolverService, useValue: mockResolver },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GradesTeacherStatsController>(
      GradesTeacherStatsController,
    );
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates assessment-stats with tenant from req.tenantId (privileged)', async () => {
    const stats = {
      ungradedSubmissions: 1,
      upcomingAssessments: 2,
      totalAssessments: 3,
      averageClassScore: 70,
    };
    mockStats.getAssessmentStats.mockResolvedValue(stats);

    const result = await controller.getAssessmentStats(
      'teacher-1',
      makeReq('t-1'),
    );

    // Leadership must still be paired to the target teacher's school.
    expect(mockResolver.assertCrossTeacherScope).toHaveBeenCalledWith(
      'user-1',
      'teacher-1',
      't-1',
    );
    expect(mockResolver.isSameStaff).not.toHaveBeenCalled();
    expect(mockStats.getAssessmentStats).toHaveBeenCalledWith(
      'teacher-1',
      't-1',
    );
    expect(result).toBe(stats);
  });

  it('uses user.tenant_id, and refuses with 403 when no tenant exists', async () => {
    mockStats.getAssessmentStats.mockResolvedValue({});
    await controller.getAssessmentStats('teacher-1', makeReq(undefined, 't-2'));
    expect(mockStats.getAssessmentStats).toHaveBeenCalledWith(
      'teacher-1',
      't-2',
    );

    mockStats.getAssessmentStats.mockClear();
    await expect(
      controller.getAssessmentStats('teacher-1', makeReq(undefined, undefined)),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(mockStats.getAssessmentStats).not.toHaveBeenCalled();
  });

  it('delegates class-performance with tenant from JWT (privileged)', async () => {
    const rows = [{ classId: 'cs-1' }];
    mockPerf.getClassPerformance.mockResolvedValue(rows);

    const result = await controller.getClassPerformance(
      'teacher-1',
      makeReq('t-1'),
    );

    expect(mockResolver.isSameStaff).not.toHaveBeenCalled();
    expect(mockResolver.assertCrossTeacherScope).toHaveBeenCalled();
    expect(mockPerf.getClassPerformance).toHaveBeenCalledWith(
      'teacher-1',
      't-1',
    );
    expect(result).toBe(rows);
  });

  describe('plain TEACHER self-scope (object-level auth)', () => {
    const teacherReq = (sub: string) =>
      makeReq('t-1', undefined, [APP_ROLES.TEACHER], sub);

    it('allows a teacher to read their OWN assessment-stats', async () => {
      mockResolver.isSameStaff.mockResolvedValue(true);
      mockStats.getAssessmentStats.mockResolvedValue({ totalAssessments: 5 });

      await controller.getAssessmentStats('teacher-1', teacherReq('user-9'));

      expect(mockResolver.isSameStaff).toHaveBeenCalledWith(
        'user-9',
        'teacher-1',
        't-1',
      );
      expect(mockStats.getAssessmentStats).toHaveBeenCalledWith(
        'teacher-1',
        't-1',
      );
    });

    it('forbids a teacher reading a COLLEAGUE assessment-stats', async () => {
      mockResolver.isSameStaff.mockResolvedValue(false);

      await expect(
        controller.getAssessmentStats('other-teacher', teacherReq('user-9')),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockStats.getAssessmentStats).not.toHaveBeenCalled();
    });

    it('forbids a teacher reading a COLLEAGUE class-performance', async () => {
      mockResolver.isSameStaff.mockResolvedValue(false);

      await expect(
        controller.getClassPerformance('other-teacher', teacherReq('user-9')),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPerf.getClassPerformance).not.toHaveBeenCalled();
    });

    it('allows a teacher to read their OWN class-performance', async () => {
      mockResolver.isSameStaff.mockResolvedValue(true);
      mockPerf.getClassPerformance.mockResolvedValue([]);

      await controller.getClassPerformance('teacher-1', teacherReq('user-9'));

      expect(mockResolver.isSameStaff).toHaveBeenCalledWith(
        'user-9',
        'teacher-1',
        't-1',
      );
      expect(mockPerf.getClassPerformance).toHaveBeenCalledWith(
        'teacher-1',
        't-1',
      );
    });

    it('grants the cross-teacher view to HOD and SCHOOL_ADMIN', async () => {
      mockStats.getAssessmentStats.mockResolvedValue({});

      await controller.getAssessmentStats(
        'other-teacher',
        makeReq('t-1', undefined, [APP_ROLES.HOD], 'user-hod'),
      );
      await controller.getAssessmentStats(
        'other-teacher',
        makeReq('t-1', undefined, [APP_ROLES.SCHOOL_ADMIN], 'user-sa'),
      );

      expect(mockResolver.isSameStaff).not.toHaveBeenCalled();
      expect(mockResolver.assertCrossTeacherScope).toHaveBeenCalledTimes(2);
      expect(mockStats.getAssessmentStats).toHaveBeenCalledTimes(2);
    });

    it('denies a leadership role that does not cover the target teacher school', async () => {
      mockResolver.assertCrossTeacherScope.mockRejectedValueOnce(
        new ForbiddenException('outside school scope'),
      );

      await expect(
        controller.getAssessmentStats(
          'teacher-b',
          makeReq('t-1', undefined, [APP_ROLES.PRINCIPAL], 'principal-a'),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockStats.getAssessmentStats).not.toHaveBeenCalled();
    });
  });
});
