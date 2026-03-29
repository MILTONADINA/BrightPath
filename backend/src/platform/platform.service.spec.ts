import { Test, TestingModule } from '@nestjs/testing';
import { PlatformService } from './platform.service';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

describe('PlatformService', () => {
  let service: PlatformService;
  let prisma: any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PlatformService,
        {
          provide: PrismaService,
          useValue: {
            tenants: {
              count: jest.fn(),
              findMany: jest.fn(),
              findUnique: jest.fn(),
              update: jest.fn(),
            },
            profiles: { count: jest.fn() },
            payments: { aggregate: jest.fn() },
            students: { count: jest.fn() },
            staff: { count: jest.fn() },
            class_sections: { count: jest.fn() },
            plan_definitions: { findMany: jest.fn() },
            $queryRaw: jest.fn(),
          },
        },
        {
          provide: RedisService,
          useValue: {
            get: jest.fn(),
            set: jest.fn(),
            isAvailable: jest.fn().mockReturnValue(false),
          },
        },
      ],
    }).compile();

    service = module.get<PlatformService>(PlatformService);
    prisma = module.get(PrismaService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getPlatformStats', () => {
    it('should return aggregate platform statistics', async () => {
      prisma.tenants.count
        .mockResolvedValueOnce(10)  // totalTenants
        .mockResolvedValueOnce(8);  // activeTenants
      prisma.profiles.count.mockResolvedValue(500);

      const result = await service.getPlatformStats();

      expect(result.totalTenants).toBe(10);
      expect(result.activeTenants).toBe(8);
      expect(result.totalUsers).toBe(500);
    });
  });

  describe('getPlatformRevenue', () => {
    it('should return total completed payment amount', async () => {
      prisma.payments.aggregate.mockResolvedValue({ _sum: { amount: 50000 } });

      const result = await service.getPlatformRevenue('2026-01-01', '2026-12-31');

      expect(result).toBe(50000);
      expect(prisma.payments.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'completed' }),
        }),
      );
    });

    it('should return 0 when no payments exist', async () => {
      prisma.payments.aggregate.mockResolvedValue({ _sum: { amount: null } });

      const result = await service.getPlatformRevenue('2026-01-01', '2026-12-31');

      expect(result).toBe(0);
    });
  });

  describe('getTenants', () => {
    it('should return all tenants ordered by name', async () => {
      const mockTenants = [{ id: 't1', name: 'Alpha School' }];
      prisma.tenants.findMany.mockResolvedValue(mockTenants);

      const result = await service.getTenants();

      expect(result).toEqual(mockTenants);
      expect(prisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ orderBy: { name: 'asc' } }),
      );
    });
  });

  describe('getTenantAnalytics', () => {
    it('should return tenant-scoped counts', async () => {
      prisma.students.count.mockResolvedValue(150);
      prisma.staff.count.mockResolvedValue(20);
      prisma.class_sections.count.mockResolvedValue(6);

      const result = await service.getTenantAnalytics('t1');

      expect(result.studentCount).toBe(150);
      expect(prisma.students.count).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 't1' } }),
      );
    });
  });
});
