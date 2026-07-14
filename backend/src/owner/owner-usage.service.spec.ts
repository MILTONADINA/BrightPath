import { Test, TestingModule } from '@nestjs/testing';
import { OwnerUsageService } from './owner-usage.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerUsageService', () => {
  let service: OwnerUsageService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    plan_instances: { findFirst: jest.Mock };
    plan_definitions: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    students: { count: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn() },
      plan_instances: { findFirst: jest.fn() },
      plan_definitions: { findUnique: jest.fn() },
      tenants: { findUnique: jest.fn() },
      students: { count: jest.fn() },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerUsageService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OwnerUsageService);
  });

  const withTenant = (tenantId: string | null) =>
    prisma.profiles.findUnique.mockResolvedValue(
      tenantId === null ? null : { tenant_id: tenantId },
    );

  describe('planCode', () => {
    it('returns { planCode: null } when there is no tenant context', async () => {
      withTenant(null);
      const res = await service.planCode('user-1');
      expect(res).toEqual({ planCode: null });
      expect(prisma.plan_instances.findFirst).not.toHaveBeenCalled();
    });

    it('prefers the active plan instance definition tier, tenant-scoped', async () => {
      withTenant('tenant-1');
      prisma.plan_instances.findFirst.mockResolvedValue({
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findUnique.mockResolvedValue({ tier: 'premium' });

      const res = await service.planCode('user-1');

      expect(prisma.plan_instances.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1', status: 'active' },
        orderBy: { created_at: 'desc' },
        select: { plan_definition_id: true },
      });
      expect(res).toEqual({ planCode: 'premium' });
      expect(prisma.tenants.findUnique).not.toHaveBeenCalled();
    });

    it('falls back to tenants.subscription_tier when no active instance', async () => {
      withTenant('tenant-1');
      prisma.plan_instances.findFirst.mockResolvedValue(null);
      prisma.tenants.findUnique.mockResolvedValue({
        subscription_tier: 'trial',
      });

      const res = await service.planCode('user-1');
      expect(res).toEqual({ planCode: 'trial' });
    });

    it('falls back when the instance has no linked definition', async () => {
      withTenant('tenant-1');
      prisma.plan_instances.findFirst.mockResolvedValue({
        plan_definition_id: null,
      });
      prisma.tenants.findUnique.mockResolvedValue({
        subscription_tier: 'starter',
      });

      const res = await service.planCode('user-1');
      expect(prisma.plan_definitions.findUnique).not.toHaveBeenCalled();
      expect(res).toEqual({ planCode: 'starter' });
    });

    it('falls back when the linked definition has no tier', async () => {
      withTenant('tenant-1');
      prisma.plan_instances.findFirst.mockResolvedValue({
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findUnique.mockResolvedValue({ tier: null });
      prisma.tenants.findUnique.mockResolvedValue({
        subscription_tier: 'growth',
      });

      const res = await service.planCode('user-1');
      expect(res).toEqual({ planCode: 'growth' });
    });

    it('returns { planCode: null } when nothing resolves', async () => {
      withTenant('tenant-1');
      prisma.plan_instances.findFirst.mockResolvedValue(null);
      prisma.tenants.findUnique.mockResolvedValue(null);

      const res = await service.planCode('user-1');
      expect(res).toEqual({ planCode: null });
    });
  });

  describe('latestUsage', () => {
    it('returns zeros when there is no tenant context', async () => {
      withTenant(null);
      const res = await service.latestUsage('user-1');
      expect(res).toEqual({ student_count: 0, storage_gb: 0 });
      expect(prisma.students.count).not.toHaveBeenCalled();
    });

    it('counts active, non-deleted students scoped to the tenant', async () => {
      withTenant('tenant-1');
      prisma.students.count.mockResolvedValue(9);

      const res = await service.latestUsage('user-1');

      expect(prisma.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          current_status: 'active',
        },
      });
      expect(res).toEqual({ student_count: 9, storage_gb: 0 });
    });
  });
});
