import { Test, TestingModule } from '@nestjs/testing';
import { StatsService } from './stats.service';
import { StatsDashboardService } from './stats-dashboard.service';
import { UsageMetricsService } from './usage-metrics.service';
import { StatsMetricsService } from './stats-metrics.service';
import { StatsTenantAnalyticsService } from './stats-tenant-analytics.service';
import { StatsTrendsService } from './stats-trends.service';
import { StatsClassService } from './stats-class.service';
import { AnalyticsValidationRulesService } from './analytics-validation-rules.service';
import { PrismaService } from '../prisma/prisma.service';

describe('StatsService', () => {
  let service: StatsService;

  const mockPrismaService = {
    tenants: {
      findUnique: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    students: {
      count: jest.fn(),
      findMany: jest.fn(),
    },
    staff: {
      count: jest.fn(),
    },
    classes: {
      count: jest.fn(),
    },
    user_invitations_v2: {
      count: jest.fn(),
    },
    attendance_entries: {
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    attendance_records: {
      findMany: jest.fn(),
    },
    invoices: {
      findMany: jest.fn(),
      aggregate: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
    },
    onboarding_state: {
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    system_settings: {
      findFirst: jest.fn(),
    },
    user_roles: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StatsService,
        StatsDashboardService,
        UsageMetricsService,
        StatsMetricsService,
        StatsTenantAnalyticsService,
        StatsTrendsService,
        StatsClassService,
        AnalyticsValidationRulesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<StatsService>(StatsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getDashboardStats', () => {
    it('should return key statistics', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        currency: 'KES',
      });
      mockPrismaService.students.count
        .mockResolvedValueOnce(500)
        .mockResolvedValueOnce(450);
      mockPrismaService.staff.count.mockResolvedValue(50);
      mockPrismaService.classes.count.mockResolvedValue(20);
      mockPrismaService.user_invitations_v2.count.mockResolvedValue(5);
      mockPrismaService.attendance_entries.aggregate.mockResolvedValue({
        _count: { id: 100 },
      });
      mockPrismaService.attendance_entries.count.mockResolvedValue(85);
      mockPrismaService.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 100000, amount_paid: 75000 },
      });

      const stats = await service.getDashboardStats('user-1');

      expect(stats.totalStudents).toBe(500);
      expect(stats.totalStaff).toBe(50);
    });
  });

  describe('getOnboardingStats', () => {
    it('should return onboarding progress', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.onboarding_state.aggregate.mockResolvedValue({
        _count: { id: 100 },
      });
      mockPrismaService.onboarding_state.count.mockResolvedValue(80);

      const stats = await service.getOnboardingStats('user-1');

      expect(stats.totalProfiles).toBe(100);
      expect(stats.completedProfiles).toBe(80);
    });
  });
});
