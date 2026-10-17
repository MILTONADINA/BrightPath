import { Test, TestingModule } from '@nestjs/testing';
import { AnalyticsGradeLevelsController } from './analytics-grade-levels.controller';
import { StatsGradeLevelsService } from './stats-grade-levels.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AnalyticsGradeLevelsController', () => {
  let controller: AnalyticsGradeLevelsController;

  const mockGradeLevelsService = {
    getGradeLevelOverview: jest.fn(),
  };

  const mockUser = { userId: 'user-1' };
  const authorizedRoleRows = [
    { role: 'principal', organization_id: 'school-a' },
  ];
  const req = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    authorizedRoleRows,
  } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AnalyticsGradeLevelsController],
      providers: [
        {
          provide: StatsGradeLevelsService,
          useValue: mockGradeLevelsService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AnalyticsGradeLevelsController>(
      AnalyticsGradeLevelsController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('getGradeLevelOverview delegates to the service scoped by userId', async () => {
    const payload = [{ gradeLevel: 'Grade 1', enrollment: 42 }];
    mockGradeLevelsService.getGradeLevelOverview.mockResolvedValue(payload);

    const result = await controller.getGradeLevelOverview(mockUser, req);

    expect(mockGradeLevelsService.getGradeLevelOverview).toHaveBeenCalledWith(
      'user-1',
      {
        tenantId: 'tenant-1',
        userId: 'user-1',
        authorizedRoleRows,
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-a'],
        },
      },
    );
    expect(result).toBe(payload);
  });
});
