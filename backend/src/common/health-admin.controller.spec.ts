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

  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: { tenantWide: true, organizationIds: [] },
  } as any;

  const rlsRows = (failed: string[] = []) =>
    ['profiles', 'students', 'invoices', 'payments', 'grades'].map((table) => ({
      table_name: table,
      rls_enabled: !failed.includes(table),
      policy_present: !failed.includes(table),
    }));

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
      mockPrisma.$queryRaw.mockResolvedValue(rlsRows());
      const result = await controller.checkRlsPolicies();
      expect(result).toMatchObject({ passed: 5, failed: 0 });
      expect(result.total).toBe(5);
      expect(result.checks).toHaveLength(5);
    });

    it('marks missing metadata rows as failed instead of false-green', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.checkRlsPolicies();
      expect(result.failed).toBe(5);
      expect(result.passed).toBe(0);
    });

    it('reports disabled RLS or a missing policy as failure', async () => {
      const rows = rlsRows(['invoices']);
      rows.find((row) => row.table_name === 'payments')!.policy_present = false;
      mockPrisma.$queryRaw.mockResolvedValue(rows);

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
      expect(mockPrisma.students.count).toHaveBeenCalledWith({
        where: { profile_id: null, tenant_id: 'tenant-1' },
      });
      expect(mockPrisma.invoices.count).toHaveBeenCalledWith({
        where: { total_amount: { lt: 0 }, tenant_id: 'tenant-1' },
      });
    });

    it('restricts school-scoped anomaly counts to the authorizing schools', async () => {
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.invoices.count.mockResolvedValue(0);

      await controller.checkDataIntegrity({
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        organizationScope: {
          tenantWide: false,
          organizationIds: ['school-A'],
        },
      } as never);

      // students.organization_id is REQUIRED (no null branch); invoices' is nullable.
      const scope = {
        AND: [
          {
            OR: [
              { organization_id: { in: ['school-A'] } },
              { organization_id: null },
            ],
          },
        ],
      };
      expect(mockPrisma.students.count).toHaveBeenCalledWith({
        where: {
          profile_id: null,
          tenant_id: 'tenant-1',
          organization_id: { in: ['school-A'] },
        },
      });
      expect(mockPrisma.invoices.count).toHaveBeenCalledWith({
        where: {
          total_amount: { lt: 0 },
          tenant_id: 'tenant-1',
          ...scope,
        },
      });
    });

    it('fails closed before querying when tenant_id is absent', async () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      await expect(controller.checkDataIntegrity(noTenantReq)).rejects.toThrow(
        'Tenant context is required',
      );
      expect(mockPrisma.students.count).not.toHaveBeenCalled();
      expect(mockPrisma.invoices.count).not.toHaveBeenCalled();
    });
  });

  describe('checkPerformance', () => {
    it('should count slow queries', async () => {
      mockPrisma.$queryRaw.mockResolvedValue([]);
      const result = await controller.checkPerformance(mockReq);
      expect(result).toHaveProperty('slowQueries');
      expect(result).toHaveProperty('totalChecked', 3);
      expect(mockPrisma.$queryRaw).toHaveBeenCalledTimes(3);
      for (const call of mockPrisma.$queryRaw.mock.calls) {
        expect(call[1]).toBe('tenant-1');
        expect(call[0].join('?')).toContain('tenant_id = ?');
      }
    });

    it('fails closed before raw queries without tenant_id', async () => {
      const noTenantReq = { user: { sub: 'user-1' } } as any;
      await expect(controller.checkPerformance(noTenantReq)).rejects.toThrow(
        'Tenant context is required',
      );
      expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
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
    it('derives the RLS check from PostgreSQL control metadata', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(rlsRows());
      const result = await controller.checkSecurity();
      expect(result.passed).toBe(2);
      expect(result.total).toBe(2);
      expect(result.checks).toHaveLength(2);
    });

    it('turns red when a table has RLS disabled', async () => {
      mockPrisma.$queryRaw.mockResolvedValue(rlsRows(['students']));
      const result = await controller.checkSecurity();
      expect(result.passed).toBe(1);
      expect(result.checks[1]).toMatchObject({ passed: false });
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
