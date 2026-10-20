import { GradeStatsQueryDto } from './dto/grade-stats-query.dto';
import { authenticatedRequestFixture } from '../../test/request-fixture';
import { Test, TestingModule } from '@nestjs/testing';
import { GradesStatsController } from './grades-stats.controller';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ForbiddenException } from '@nestjs/common';

describe('GradesStatsController', () => {
  let controller: GradesStatsController;

  const listService = {
    gradeStatsByTerm: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GradesStatsController],
      providers: [
        { provide: GradesAssessmentsListService, useValue: listService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(GradesStatsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('gradeStats', () => {
    it('delegates to gradeStatsByTerm with tenant + termId', async () => {
      listService.gradeStatsByTerm.mockResolvedValue([
        { assessment_id: 'a1', entered_count: 3 },
      ]);
      const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;
      const result = await controller.gradeStats(
        { termId: 'term1' } as any,
        req,
      );
      expect(listService.gradeStatsByTerm).toHaveBeenCalledWith('t1', 'term1', {
        userId: 'u1',
        roles: [],
      });
      expect(result).toEqual([{ assessment_id: 'a1', entered_count: 3 }]);
    });

    it('rejects with 403 and never calls the service when the tenant is missing', async () => {
      await expect(async () =>
        controller.gradeStats(
          Object.assign(new GradeStatsQueryDto(), { termId: 'term1' }),
          authenticatedRequestFixture({ user: {} }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(listService.gradeStatsByTerm).not.toHaveBeenCalled();
    });
  });
});
