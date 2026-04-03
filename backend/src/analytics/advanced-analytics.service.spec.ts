import { Test, TestingModule } from '@nestjs/testing';
import { AdvancedAnalyticsService } from './advanced-analytics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AdvancedAnalyticsService', () => {
  let service: AdvancedAnalyticsService;

  const mockPrismaService = {
    profiles: {
      findUnique: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
    attendance: {
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    students: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AdvancedAnalyticsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AdvancedAnalyticsService>(AdvancedAnalyticsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getPerformanceTrends', () => {
    it('should return empty array if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: null });

      const result = await service.getPerformanceTrends('user-1');

      expect(result).toEqual([]);
    });

    it('should query grades scoped by tenant_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
      mockPrismaService.grades.findMany.mockResolvedValue([]);

      await service.getPerformanceTrends('user-1');

      expect(mockPrismaService.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });
  });
});
