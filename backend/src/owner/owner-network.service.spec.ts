import { Test, TestingModule } from '@nestjs/testing';
import { OwnerNetworkService } from './owner-network.service';
import { PrismaService } from '../prisma/prisma.service';

describe('OwnerNetworkService', () => {
  let service: OwnerNetworkService;
  const mockPrisma = {
    schools: { count: jest.fn() },
    students: { count: jest.fn() },
    staff: { count: jest.fn() },
    tenant_subscription: { findFirst: jest.fn(), create: jest.fn() },
    plan_catalog: { findUnique: jest.fn() },
    organizations: { findMany: jest.fn() },
    tenants: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    // $transaction runs the callback against the same mock client.
    $transaction: jest.fn((cb: (tx: typeof mockPrisma) => unknown) =>
      cb(mockPrisma),
    ),
  };

  const mockTenantId = 'tenant-uuid-1';

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerNetworkService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get<OwnerNetworkService>(OwnerNetworkService);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('getNetworkStats', () => {
    it('should return correct stats structure', async () => {
      mockPrisma.schools.count.mockResolvedValue(5);
      mockPrisma.students.count.mockResolvedValue(200);
      mockPrisma.staff.count.mockResolvedValue(30);

      const result = await service.getNetworkStats(mockTenantId);

      expect(result).toEqual({
        totalSchools: 5,
        totalStudents: 200,
        totalStaff: 30,
      });
    });

    it('should scope counts to tenant and count all non-terminated staff', async () => {
      mockPrisma.schools.count.mockResolvedValue(0);
      mockPrisma.students.count.mockResolvedValue(0);
      mockPrisma.staff.count.mockResolvedValue(0);

      await service.getNetworkStats(mockTenantId);

      expect(mockPrisma.schools.count).toHaveBeenCalledWith({
        where: { tenant_id: mockTenantId },
      });
      expect(mockPrisma.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: mockTenantId,
          deleted_at: null,
          current_status: 'active',
        },
      });
      // Headcount must include contract/probation/on-leave staff — only the
      // departed (`terminated`) are excluded.
      expect(mockPrisma.staff.count).toHaveBeenCalledWith({
        where: {
          tenant_id: mockTenantId,
          deleted_at: null,
          employment_status: { not: 'terminated' },
        },
      });
    });
  });

  describe('getNetworkSubscription', () => {
    it('should return active subscription with plan', async () => {
      const sub = {
        id: 'sub-1',
        tenant_id: mockTenantId,
        status: 'active',
        plan_catalog: { name: 'pro', display_name: 'Pro Plan' },
      };
      mockPrisma.tenant_subscription.findFirst.mockResolvedValue(sub);

      const result = await service.getNetworkSubscription(mockTenantId);

      expect(result).toEqual(sub);
      expect(mockPrisma.tenant_subscription.findFirst).toHaveBeenCalledWith({
        where: { tenant_id: mockTenantId, status: 'active' },
        include: {
          plan_catalog: { select: { name: true, display_name: true } },
        },
      });
    });

    it('should return null when no active subscription', async () => {
      mockPrisma.tenant_subscription.findFirst.mockResolvedValue(null);

      const result = await service.getNetworkSubscription(mockTenantId);

      expect(result).toBeNull();
    });
  });

  describe('getInstitutions', () => {
    it('should return child tenants linked via settings.parent_tenant_id', async () => {
      mockPrisma.tenants.findMany.mockResolvedValue([
        { id: 'tenant-2', schools: [] },
      ]);

      const result = await service.getInstitutions(mockTenantId);

      expect(mockPrisma.tenants.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: { not: mockTenantId },
            settings: { path: ['parent_tenant_id'], equals: mockTenantId },
          }),
        }),
      );
      expect(result).toHaveLength(1);
    });

    it('should reject a missing tenant context', async () => {
      await expect(service.getInstitutions('')).rejects.toThrow(
        'Tenant context required',
      );
      expect(mockPrisma.tenants.findMany).not.toHaveBeenCalled();
    });
  });

  describe('createInstitution', () => {
    it('should create a child tenant linked to the owner with a pending admin', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });

      const result = await service.createInstitution(
        {
          name: 'My School',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
        },
        mockTenantId,
      );

      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.tenants.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'My School',
          slug: 'my-school',
          type: 'k12',
          country_code: 'KE',
          status: 'active',
          settings: {
            parent_tenant_id: mockTenantId,
            pending_admin: { email: 'admin@test.com', name: 'Admin' },
          },
        }),
      });
      // No plan provided → no subscription row.
      expect(mockPrisma.tenant_subscription.create).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'new-tenant' });
    });

    it('should use provided slug', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });

      await service.createInstitution(
        {
          name: 'My School',
          slug: 'custom-slug',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
        },
        mockTenantId,
      );

      expect(mockPrisma.tenants.create).toHaveBeenCalledWith({
        data: expect.objectContaining({ slug: 'custom-slug' }),
      });
    });

    it('should provision a subscription when a valid plan_id is supplied', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });
      mockPrisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'plan-1',
        monthly_price_cents: 0,
        is_active: true,
      });

      await service.createInstitution(
        {
          name: 'My School',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
          plan_id: 'plan-1',
        },
        mockTenantId,
      );

      expect(mockPrisma.plan_catalog.findUnique).toHaveBeenCalledWith({
        where: { id: 'plan-1' },
      });
      expect(mockPrisma.tenant_subscription.create).toHaveBeenCalledWith({
        // R23: a billing period so the lifecycle cron can transition it.
        data: expect.objectContaining({
          tenant_id: 'new-tenant',
          plan_id: 'plan-1',
          status: 'active',
          current_period_start: expect.any(Date),
          current_period_end: expect.any(Date),
        }),
      });
    });

    it('should leave a paid child subscription pending until billing activates it', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });
      mockPrisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'paid-plan',
        monthly_price_cents: 5_000,
        is_active: true,
      });

      await service.createInstitution(
        {
          name: 'Paid School',
          admin_email: 'admin@test.com',
          admin_name: 'Admin',
          plan_id: 'paid-plan',
        },
        mockTenantId,
      );

      expect(mockPrisma.tenant_subscription.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 'new-tenant',
          plan_id: 'paid-plan',
          status: 'pending',
        },
      });
    });

    it('should reject an unknown plan_id with NotFoundException', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });
      mockPrisma.plan_catalog.findUnique.mockResolvedValue(null);

      await expect(
        service.createInstitution(
          {
            name: 'My School',
            admin_email: 'admin@test.com',
            admin_name: 'Admin',
            plan_id: 'missing-plan',
          },
          mockTenantId,
        ),
      ).rejects.toThrow('Plan not found');

      expect(mockPrisma.tenant_subscription.create).not.toHaveBeenCalled();
    });

    it('should reject an inactive plan before provisioning a subscription', async () => {
      mockPrisma.tenants.create.mockResolvedValue({ id: 'new-tenant' });
      mockPrisma.plan_catalog.findUnique.mockResolvedValue({
        id: 'retired-plan',
        monthly_price_cents: 0,
        is_active: false,
      });

      await expect(
        service.createInstitution(
          {
            name: 'Retired Plan School',
            admin_email: 'admin@test.com',
            admin_name: 'Admin',
            plan_id: 'retired-plan',
          },
          mockTenantId,
        ),
      ).rejects.toThrow('Plan not found');

      expect(mockPrisma.tenant_subscription.create).not.toHaveBeenCalled();
    });

    it('should reject a slug collision with a clean ConflictException (not a raw P2002 500)', async () => {
      // tenants.slug is unique platform-wide; a colliding name must surface as
      // a 409 instead of an opaque Prisma error. feature-36 FR-024: the unique
      // constraint on the insert decides the collision, not a findUnique pre-check.
      mockPrisma.tenants.create.mockRejectedValue(
        Object.assign(new Error('Unique constraint failed'), { code: 'P2002' }),
      );

      await expect(
        service.createInstitution(
          {
            name: 'Sunrise Academy',
            admin_email: 'admin@test.com',
            admin_name: 'Admin',
          },
          mockTenantId,
        ),
      ).rejects.toThrow('An institution with this name already exists');

      expect(mockPrisma.tenants.findUnique).not.toHaveBeenCalled();
      expect(mockPrisma.tenants.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ slug: 'sunrise-academy' }),
        }),
      );
    });

    it('should reject a missing tenant context', async () => {
      await expect(
        service.createInstitution(
          {
            name: 'My School',
            admin_email: 'admin@test.com',
            admin_name: 'Admin',
          },
          '',
        ),
      ).rejects.toThrow('Tenant context required');
      expect(mockPrisma.$transaction).not.toHaveBeenCalled();
    });
  });
});
