import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsPredictiveController } from './analytics-predictive.controller';
import { AnalyticsPredictiveService } from './analytics-predictive.service';
import { AnalyticsListsService } from './analytics-lists.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('AnalyticsPredictiveController', () => {
  let controller: AnalyticsPredictiveController;
  const predictive = {
    gradeTrends: jest.fn(),
    attendancePatterns: jest.fn(),
    detectPatterns: jest.fn(),
  };
  const lists = {
    recentAlerts: jest.fn(),
    policyTemplates: jest.fn(),
  };
  const req = {
    user: { sub: 'u1', tenant_id: 't1' },
    authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
  } as never;
  const context = {
    tenantId: 't1',
    userId: 'u1',
    authorizedRoleRows: [{ role: 'admin', organization_id: 'school-a' }],
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsPredictiveController],
      providers: [
        { provide: AnalyticsPredictiveService, useValue: predictive },
        { provide: AnalyticsListsService, useValue: lists },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AnalyticsPredictiveController);
  });

  afterEach(() => jest.clearAllMocks());

  it('recentAlerts delegates with caller sub + limit', async () => {
    lists.recentAlerts.mockResolvedValue([]);
    await controller.recentAlerts({ limit: 5 }, req);
    expect(lists.recentAlerts).toHaveBeenCalledWith('u1', 5, context);
  });

  it('policyTemplates delegates with caller sub + category', async () => {
    lists.policyTemplates.mockResolvedValue([]);
    await controller.policyTemplates({ category: 'attendance' }, req);
    expect(lists.policyTemplates).toHaveBeenCalledWith(
      'u1',
      'attendance',
      context,
    );
  });

  it('gradeTrends delegates with caller sub + studentId + periods', async () => {
    predictive.gradeTrends.mockResolvedValue([]);
    await controller.gradeTrends('s1', { periods: 12 }, req);
    expect(predictive.gradeTrends).toHaveBeenCalledWith(
      'u1',
      's1',
      12,
      context,
    );
  });

  it('attendancePatterns delegates with caller sub + studentId', async () => {
    predictive.attendancePatterns.mockResolvedValue({ student_id: 's1' });
    expect(await controller.attendancePatterns('s1', req)).toEqual({
      student_id: 's1',
    });
    expect(predictive.attendancePatterns).toHaveBeenCalledWith(
      'u1',
      's1',
      context,
    );
  });

  it('detectPatterns delegates with caller sub + studentId', async () => {
    predictive.detectPatterns.mockResolvedValue({ student_id: 's1' });
    await controller.detectPatterns('s1', req);
    expect(predictive.detectPatterns).toHaveBeenCalledWith('u1', 's1', context);
  });
});
