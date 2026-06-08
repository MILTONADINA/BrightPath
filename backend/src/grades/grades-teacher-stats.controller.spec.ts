import { Test, TestingModule } from '@nestjs/testing';
import { GradesTeacherStatsController } from './grades-teacher-stats.controller';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('GradesTeacherStatsController', () => {
  let controller: GradesTeacherStatsController;

  const mockStats = { getAssessmentStats: jest.fn() };
  const mockPerf = { getClassPerformance: jest.fn() };

  const makeReq = (
    tenantId?: string,
    userTenant?: string,
  ): AuthenticatedRequest =>
    ({
      user: { sub: 'user-1', tenant_id: userTenant },
      tenantId,
    }) as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesTeacherStatsController],
      providers: [
        { provide: GradesTeacherStatsService, useValue: mockStats },
        { provide: GradesTeacherPerformanceService, useValue: mockPerf },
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

  it('delegates assessment-stats with tenant from req.tenantId', async () => {
    const stats = {
      ungradedSubmissions: 1,
      upcomingAssessments: 2,
      totalAssessments: 3,
      averageClassScore: 70,
    };
    mockStats.getAssessmentStats.mockResolvedValue(stats);

    const result = controller.getAssessmentStats('teacher-1', makeReq('t-1'));

    expect(mockStats.getAssessmentStats).toHaveBeenCalledWith(
      'teacher-1',
      't-1',
    );
    await expect(result).resolves.toBe(stats);
  });

  it('falls back to user.tenant_id then empty string', async () => {
    mockStats.getAssessmentStats.mockResolvedValue({});
    controller.getAssessmentStats('teacher-1', makeReq(undefined, 't-2'));
    expect(mockStats.getAssessmentStats).toHaveBeenCalledWith(
      'teacher-1',
      't-2',
    );

    controller.getAssessmentStats('teacher-1', makeReq(undefined, undefined));
    expect(mockStats.getAssessmentStats).toHaveBeenCalledWith('teacher-1', '');
  });

  it('delegates class-performance with tenant from JWT', async () => {
    const rows = [{ classId: 'cs-1' }];
    mockPerf.getClassPerformance.mockResolvedValue(rows);

    const result = controller.getClassPerformance('teacher-1', makeReq('t-1'));

    expect(mockPerf.getClassPerformance).toHaveBeenCalledWith(
      'teacher-1',
      't-1',
    );
    await expect(result).resolves.toBe(rows);
  });
});
