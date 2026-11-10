import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsRiskController } from './analytics-risk.controller';
import { AnalyticsRiskService } from './analytics-risk.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsRiskController', () => {
  let controller: AnalyticsRiskController;
  const service = {
    listAlerts: jest.fn(),
    calculate: jest.fn(),
    calculateBulk: jest.fn(),
  };
  const authorizedRoleRows = [{ role: 'admin', organization_id: 'school-a' }];
  const req = {
    user: { sub: 'u1', tenant_id: 'tenant-1' },
    authorizedRoleRows,
  } as never;
  const context = {
    tenantId: 'tenant-1',
    userId: 'u1',
    authorizedRoleRows,
    organizationScope: {
      tenantWide: false,
      organizationIds: ['school-a'],
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsRiskController],
      providers: [{ provide: AnalyticsRiskService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AnalyticsRiskController);
  });

  afterEach(() => jest.clearAllMocks());

  it('listAlerts delegates with caller sub, filters and the page window', async () => {
    service.listAlerts.mockResolvedValue({
      data: [],
      meta: { limit: 10, hasMore: false, nextCursor: null },
    });
    await controller.listAlerts(
      { status: 'new', severity: 'high', limit: 10, after: 'c1' },
      req,
    );
    expect(service.listAlerts).toHaveBeenCalledWith(
      'u1',
      'new',
      'high',
      context,
      { limit: 10, after: 'c1' },
    );
  });

  it('calculate delegates with caller sub + studentId and returns a review cue, not a risk level', async () => {
    service.calculate.mockResolvedValue({
      student_id: 's1',
      risk_score: 50,
      risk_level: 'high',
      factors: [
        {
          factor: 'attendance',
          weight: 0.5,
          description: 'Attendance rate 40%',
        },
      ],
      calculated_at: '2026-11-10T00:00:00.000Z',
    });
    const out = await controller.calculate('s1', req);
    expect(service.calculate).toHaveBeenCalledWith('u1', 's1', context);
    expect(out).toMatchObject({ student_id: 's1' });
    expect(JSON.stringify(out)).not.toMatch(/risk_score|risk_level/);
  });

  it('calculateBulk delegates with caller sub + studentIds', async () => {
    service.calculateBulk.mockResolvedValue([]);
    await controller.calculateBulk({ studentIds: ['s1', 's2'] }, req);
    expect(service.calculateBulk).toHaveBeenCalledWith(
      'u1',
      ['s1', 's2'],
      context,
    );
  });
});
