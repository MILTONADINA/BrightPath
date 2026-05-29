import { Test, TestingModule } from '@nestjs/testing';
import { HealthAdminController } from './health-admin.controller';
import { HealthAdminChecksController } from './health-admin-checks.controller';
import { PrismaService } from '../prisma/prisma.service';
import { CacheService } from '../cache/cache.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('HealthAdminController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: HealthAdminController & HealthAdminChecksController;

  const mockPrisma = {
    $queryRaw: jest.fn(),
    students: { count: jest.fn() },
    invoices: { count: jest.fn() },
    mpesa_settings: { findFirst: jest.fn() },
  };

  const mockRedis = {
    isAvailable: jest.fn(),
  };

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthAdminController, HealthAdminChecksController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: CacheService, useValue: mockRedis },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<HealthAdminController>(HealthAdminController);
    const checks = module.get<HealthAdminChecksController>(
      HealthAdminChecksController,
    );
    controller = Object.assign(Object.create(null), base, checks) as any;
    for (const ctrl of [base, checks]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('checkRlsPolicies', () => {
    it('should return passed/failed counts for hardcoded tables', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.checkRlsPolicies();
      expect(result).toHaveProperty('passed');
      expect(result).toHaveProperty('failed');
      expect(result.total).toBe(5);
    });

    it('should count failures when queries throw', async () => {
      mockPrisma.$queryRaw.mockRejectedValue(new Error('RLS denied'));
      const result = await controller.checkRlsPolicies();
      expect(result.failed).toBe(5);
      expect(result.passed).toBe(0);
    });

    it('should count mixed pass/fail correctly', async () => {
      mockPrisma.$queryRaw
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([])
        .mockRejectedValueOnce(new Error('denied'))
        .mockResolvedValueOnce([])
        .mockRejectedValueOnce(new Error('denied'));

      const result = await controller.checkRlsPolicies();
      expect(result.passed).toBe(3);
      expect(result.failed).toBe(2);
    });
  });

  describe('checkDataIntegrity', () => {
    it('should return orphaned students and invalid invoices count', async () => {
      mockPrisma.students.count.mockResolvedValue(2);
      mockPrisma.invoices.count.mockResolvedValue(1);
      const result = await controller.checkDataIntegrity(mockReq);
      expect(result).toEqual({ orphanedStudents: 2, invalidInvoices: 1 });
    });

    it('should query without tenant_id filter when not provided', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.invoices.count.mockResolvedValue(0);
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      const result = await controller.checkDataIntegrity(noTenantReq);
      expect(result).toEqual({ orphanedStudents: 0, invalidInvoices: 0 });
    });
  });

  describe('checkPerformance', () => {
    it('should count slow queries', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.checkPerformance(mockReq);
      expect(result).toHaveProperty('slowQueries');
      expect(result).toHaveProperty('totalChecked', 3);
    });

    it('should handle request without tenant_id', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      const result = await controller.checkPerformance(noTenantReq);
      expect(result.totalChecked).toBe(3);
    });

    it('counts a query as slow when its duration exceeds 1 second (L131)', async () => {
      // Stub Date.now to advance by 1500ms between queries — 3 queries
      // each appearing slow.
      const realNow = Date.now;
      let now = 0;
      jest.spyOn(Date, 'now').mockImplementation(() => {
        const v = now;
        now += 1500; // each subsequent call jumps 1.5s
        return v;
      });
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.checkPerformance(mockReq);
      expect(result.slowQueries).toBeGreaterThan(0);
      Date.now = realNow;
    });
  });

  describe('checkSecurity', () => {
    it('should return static security checks', () => {
      const result = controller.checkSecurity();
      expect(result.passed).toBe(2);
      expect(result.total).toBe(2);
      expect(result.checks).toHaveLength(2);
    });
  });

  describe('checkIntegrations', () => {
    it('should return integration status with mpesa configured', async () => {
      mockPrisma.mpesa_settings = {
        findFirst: jest.fn().mockResolvedValue({ environment: 'production' }),
      };
      const result = await controller.checkIntegrations(mockReq);
      expect(result).toHaveProperty('integrations');
      expect(result).toHaveProperty('sandboxCount');
    });

    it('should return sandbox status when no mpesa settings found', async () => {
      mockPrisma.mpesa_settings = {
        findFirst: jest.fn().mockResolvedValue(null),
      };
      const result = await controller.checkIntegrations(mockReq);
      expect(result.integrations[0].configured).toBe(false);
    });

    it('should handle request without tenant_id', async () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      const result = await controller.checkIntegrations(noTenantReq);
      expect(result.integrations).toHaveLength(3);
    });
  });
});
