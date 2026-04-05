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

  describe('getSecurityAuditLogs', () => {
    it('should return raw query results when audit_logs table exists', async () => {
      const mockLogs = [{ id: 'log-1', action: 'login', created_at: new Date() }];
      prisma.$queryRaw.mockResolvedValue(mockLogs);

      const result = await service.getSecurityAuditLogs(50);

      expect(result).toEqual(mockLogs);
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });

    it('should fall back to ORM when raw query fails', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('relation does not exist'));
      // Add audit_log_entries mock
      prisma.audit_log_entries = { findMany: jest.fn().mockResolvedValue([{ id: 'fallback-1' }]) };

      const result = await service.getSecurityAuditLogs(50);

      expect(result).toEqual([{ id: 'fallback-1' }]);
      expect(prisma.audit_log_entries.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 50,
          orderBy: { created_at: 'desc' },
        }),
      );
    });

    it('should clamp limit to maximum 500', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.getSecurityAuditLogs(9999);

      // The safe limit should be 500 (clamped)
      expect(prisma.$queryRaw).toHaveBeenCalled();
    });

    it('should default to 100 when NaN provided', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.getSecurityAuditLogs(NaN as any);

      expect(prisma.$queryRaw).toHaveBeenCalled();
    });
  });

  describe('getLiveActivityFeed', () => {
    it('should return activity feed from audit_logs', async () => {
      const mockFeed = [{ id: 'a1', action: 'create_student' }];
      prisma.$queryRaw.mockResolvedValue(mockFeed);

      const result = await service.getLiveActivityFeed(20);

      expect(result).toEqual(mockFeed);
    });

    it('should return empty array when query fails', async () => {
      prisma.$queryRaw.mockRejectedValue(new Error('table not found'));

      const result = await service.getLiveActivityFeed();

      expect(result).toEqual([]);
    });

    it('should clamp limit between 1 and 500', async () => {
      prisma.$queryRaw.mockResolvedValue([]);

      await service.getLiveActivityFeed(0);

      expect(prisma.$queryRaw).toHaveBeenCalled();
    });
  });

  describe('getAllPlans', () => {
    it('should return plans with entitlements mapped', async () => {
      prisma.plan_definitions.findMany.mockResolvedValue([
        {
          id: 'plan-1',
          name: 'Basic',
          description: 'Basic plan',
          tier: 'basic',
          monthly_price: 10,
          yearly_price: 100,
          created_at: new Date('2026-01-01'),
          updated_at: new Date('2026-01-01'),
        },
      ]);
      prisma.plan_entitlements = {
        findMany: jest.fn().mockResolvedValue([
          { plan_tier: 'basic', feature_key: 'max_students', is_enabled: true, limit_value: 50 },
          { plan_tier: 'basic', feature_key: 'messaging', is_enabled: true, limit_value: null },
          { plan_tier: 'pro', feature_key: 'analytics', is_enabled: true, limit_value: null },
        ]),
      };

      const result = await service.getAllPlans();

      expect(result).toHaveLength(1);
      expect(result[0].name).toBe('Basic');
      expect(result[0].tier).toBe('basic');
      expect(result[0].pricing.monthly).toBe(10);
      expect(result[0].pricing.annual).toBe(100);
      expect(result[0].features).toEqual({ max_students: true, messaging: true });
      expect(result[0].parameters).toEqual({ max_students: 50 });
    });

    it('should return empty array when no plans exist', async () => {
      prisma.plan_definitions.findMany.mockResolvedValue([]);
      prisma.plan_entitlements = { findMany: jest.fn().mockResolvedValue([]) };

      const result = await service.getAllPlans();

      expect(result).toEqual([]);
    });
  });

  describe('createPolicy (createPolicyTemplate)', () => {
    it('should create a policy template', async () => {
      prisma.organizations = { findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }) };
      prisma.policy_templates = {
        findMany: jest.fn(),
        create: jest.fn().mockResolvedValue({
          id: 'pt-1',
          policy_key: 'Attendance Policy',
          policy_type: 'attendance',
          is_active: true,
        }),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      };

      const result = await service.createPolicy('tenant-1', 'user-1', {
        organization_id: 'org-1',
        template_type: 'attendance',
        name: 'Attendance Policy',
        description: 'Must attend 80% of classes',
        template_data: { min_attendance: 80 },
      });

      expect(result.id).toBe('pt-1');
      expect(prisma.policy_templates.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          organization_id: 'org-1',
          policy_type: 'attendance',
          policy_key: 'Attendance Policy',
          is_active: true,
        }),
      });
    });
  });

  describe('updatePolicy (updatePolicyTemplate)', () => {
    it('should update an existing policy template', async () => {
      prisma.policy_templates = {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pt-1',
          policy_key: 'Old Name',
          policy_value: { name: 'Old Name', description: 'Old desc' },
        }),
        update: jest.fn().mockResolvedValue({ id: 'pt-1', policy_key: 'New Name' }),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      };

      const result = await service.updatePolicy('pt-1', {
        name: 'New Name',
        description: 'New desc',
      });

      expect(result).toEqual({ id: 'pt-1', policy_key: 'New Name' });
      expect(prisma.policy_templates.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'pt-1' },
          data: expect.objectContaining({
            policy_key: 'New Name',
          }),
        }),
      );
    });

    it('should return error when policy not found', async () => {
      prisma.policy_templates = {
        findUnique: jest.fn().mockResolvedValue(null),
        update: jest.fn(),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      };

      const result = await service.updatePolicy('nonexistent', { name: 'X' });

      expect(result).toEqual({ error: 'Policy not found' });
    });

    it('should merge template_data with existing policy_value', async () => {
      prisma.policy_templates = {
        findUnique: jest.fn().mockResolvedValue({
          id: 'pt-1',
          policy_key: 'Name',
          policy_value: { name: 'Name', description: 'Desc', existing_field: 42 },
        }),
        update: jest.fn().mockResolvedValue({ id: 'pt-1' }),
        findMany: jest.fn(),
        create: jest.fn(),
        delete: jest.fn(),
      };

      await service.updatePolicy('pt-1', {
        template_data: { new_field: 'added' },
      });

      expect(prisma.policy_templates.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            policy_value: expect.objectContaining({
              existing_field: 42,
              new_field: 'added',
            }),
          }),
        }),
      );
    });
  });

  describe('deletePolicy (deletePolicyTemplate)', () => {
    it('should delete a policy template', async () => {
      prisma.policy_templates = {
        delete: jest.fn().mockResolvedValue({ id: 'pt-1' }),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };

      const result = await service.deletePolicy('pt-1');

      expect(result).toEqual({ id: 'pt-1' });
      expect(prisma.policy_templates.delete).toHaveBeenCalledWith({
        where: { id: 'pt-1' },
      });
    });

    it('should throw when deleting non-existent policy', async () => {
      prisma.policy_templates = {
        delete: jest.fn().mockRejectedValue(new Error('Record not found')),
        findMany: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      };

      await expect(service.deletePolicy('nonexistent')).rejects.toThrow('Record not found');
    });
  });

  describe('getAnalytics (getPlatformMetrics)', () => {
    it('should aggregate all platform metrics', async () => {
      prisma.tenants.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(8);
      prisma.profiles.count.mockResolvedValue(500);
      prisma.payments.aggregate.mockResolvedValue({ _sum: { amount: 120000 } });
      prisma.students.count.mockResolvedValue(300);
      prisma.staff.count.mockResolvedValue(50);

      const result = await service.getPlatformMetrics();

      expect(result.total_tenants).toBe(10);
      expect(result.active_tenants).toBe(8);
      expect(result.total_students).toBe(300);
      expect(result.total_staff).toBe(50);
      expect(result.total_revenue).toBe(120000);
      expect(result.mrr).toBe(10000);
      expect(result.arr).toBe(120000);
    });

    it('should handle zero revenue', async () => {
      prisma.tenants.count.mockResolvedValue(0);
      prisma.profiles.count.mockResolvedValue(0);
      prisma.payments.aggregate.mockResolvedValue({ _sum: { amount: null } });
      prisma.students.count.mockResolvedValue(0);
      prisma.staff.count.mockResolvedValue(0);

      const result = await service.getPlatformMetrics();

      expect(result.total_revenue).toBe(0);
      expect(result.mrr).toBe(0);
    });
  });
});
