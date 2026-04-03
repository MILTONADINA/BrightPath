import { Test, TestingModule } from '@nestjs/testing';
import { InsightsService } from './insights.service';
import { PrismaService } from '../prisma/prisma.service';
import { ConfigService } from '@nestjs/config';

describe('InsightsService', () => {
  let service: InsightsService;

  const mockPrismaService = {
    students: {
      count: jest.fn(),
    },
    attendance: {
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    invoices: {
      findMany: jest.fn(),
      count: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
    },
  };

  const mockConfigService = {
    get: jest.fn().mockReturnValue(null),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        InsightsService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = module.get<InsightsService>(InsightsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('clearCache', () => {
    it('should clear cached insights for a tenant', () => {
      // Access private cache to seed it
      (service as any).cache.set('tenant-1', {
        insights: [{ title: 'test' }],
        expiresAt: Date.now() + 60000,
      });

      service.clearCache('tenant-1');

      expect((service as any).cache.has('tenant-1')).toBe(false);
    });
  });

  describe('getInsights', () => {
    it('should return cached insights if not expired', async () => {
      const cachedInsights = [
        { category: 'attendance', severity: 'info', title: 'Test', description: 'desc', affectedCount: 0 },
      ];
      (service as any).cache.set('tenant-1', {
        insights: cachedInsights,
        expiresAt: Date.now() + 60000,
      });

      const result = await service.getInsights('tenant-1');

      expect(result).toEqual(cachedInsights);
    });
  });
});
