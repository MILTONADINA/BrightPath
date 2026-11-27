import { Test, TestingModule } from '@nestjs/testing';
import {
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { OwnerBillingController } from './owner-billing.controller';
import { OwnerBillingService } from './owner-billing.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('OwnerBilling', () => {
  let controller: OwnerBillingController;
  let service: OwnerBillingService;
  let prisma: {
    schools: { findFirst: jest.Mock };
    staff: { findMany: jest.Mock; findFirst: jest.Mock; count: jest.Mock };
    students: { count: jest.Mock };
    principal_transfer_requests: {
      create: jest.Mock;
      findFirst: jest.Mock;
      findMany: jest.Mock;
    };
    user_roles: { findFirst: jest.Mock };
    profiles: { findMany: jest.Mock };
    organizations: { findMany: jest.Mock };
    tenants: { findFirst: jest.Mock; findUnique: jest.Mock };
    subscription_invoices: { create: jest.Mock; findFirst: jest.Mock };
    plan_instances: { findFirst: jest.Mock; findMany: jest.Mock };
    plan_definitions: {
      findFirst: jest.Mock;
      findUnique: jest.Mock;
      findMany: jest.Mock;
    };
    $executeRaw: jest.Mock;
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  const req = (tenantId: string | null = 'tenant-1') =>
    ({ user: { sub: 'user-1', tenant_id: tenantId } }) as any;

  beforeEach(async () => {
    prisma = {
      schools: { findFirst: jest.fn() },
      staff: { findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
      students: { count: jest.fn() },
      principal_transfer_requests: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
      },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'source-principal-role',
          role: 'principal',
          organization_id: null,
        }),
      },
      profiles: { findMany: jest.fn() },
      organizations: { findMany: jest.fn() },
      // Billing periods are TENANT-LOCAL calendar months (INV-TIME-001), so the
      // zone lookup must be mocked with a real IANA zone — never left absent.
      tenants: {
        findFirst: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      subscription_invoices: { create: jest.fn(), findFirst: jest.fn() },
      plan_instances: { findFirst: jest.fn(), findMany: jest.fn() },
      plan_definitions: {
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        findMany: jest.fn(),
      },
      // Invoice generation serializes find-then-create in an advisory-locked tx;
      // the tx client IS this mock so per-model assertions hold.
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn(),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );

    const module: TestingModule = await Test.createTestingModule({
      controllers: [OwnerBillingController],
      providers: [
        OwnerBillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(OwnerBillingController);
    service = module.get(OwnerBillingService);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
    expect(service).toBeDefined();
  });

  describe('getEligiblePrincipals', () => {
    it('returns mapped principals scoped to the school org', async () => {
      prisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        organization_id: 'org-1',
      });
      prisma.staff.findMany.mockResolvedValue([
        {
          user_id: 'u-2',
          profiles: { full_name: 'Jane', email: 'jane@x.io' },
        },
      ]);

      const res = await controller.getEligiblePrincipals(
        'school-1',
        req() as any,
      );

      expect(prisma.schools.findFirst).toHaveBeenCalledWith({
        where: { id: 'school-1', tenant_id: 'tenant-1' },
        select: { id: true, organization_id: true },
      });
      expect(res).toEqual([
        { id: 'u-2', full_name: 'Jane', email: 'jane@x.io' },
      ]);
    });

    it('404s when the school is not in the caller tenant', async () => {
      prisma.schools.findFirst.mockResolvedValue(null);
      await expect(
        controller.getEligiblePrincipals('school-x', req() as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('forbids when tenant context is missing', async () => {
      await expect(async () =>
        controller.getEligiblePrincipals('school-1', req(null) as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('createPrincipalTransferRequest', () => {
    const dto = {
      schoolId: 'school-1',
      requestedPrincipalId: 'u-new',
      currentPrincipalId: 'u-old',
      reason: 'Reassignment',
    };

    it('creates a pending request with tenant forced from JWT', async () => {
      prisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        principal_id: 'prof-old',
      });
      prisma.staff.findFirst.mockResolvedValue({ user_id: 'u-old' });
      const activeMembers = new Set(['u-old', 'u-new']);
      prisma.$queryRaw.mockImplementation(
        async (query: { values: unknown[] }) => {
          const [tenantId, userId] = query.values;
          return tenantId === 'tenant-1' &&
            typeof userId === 'string' &&
            activeMembers.has(userId)
            ? [{ id: `staff-${userId}` }]
            : [];
        },
      );
      prisma.principal_transfer_requests.findFirst.mockResolvedValue(null);
      prisma.principal_transfer_requests.create.mockResolvedValue({
        id: 'r-1',
      });

      const res = await controller.createPrincipalTransferRequest(
        dto as any,
        req() as any,
      );

      expect(prisma.principal_transfer_requests.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            from_principal_id: 'u-old',
            to_principal_id: 'u-new',
            status: 'pending',
          }),
        }),
      );
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          OR: [{ profile_id: 'prof-old' }, { user_id: 'prof-old' }],
        },
        select: { user_id: true },
      });
      expect(
        prisma.$queryRaw.mock.calls.map(([query]) => query.values),
      ).toEqual([
        ['tenant-1', 'u-old'],
        ['tenant-1', 'u-new'],
      ]);
      expect(res).toEqual({ id: 'r-1' });
    });

    it('rejects when no current principal can be resolved', async () => {
      prisma.schools.findFirst.mockResolvedValue({
        id: 'school-1',
        principal_id: null,
      });
      await expect(
        controller.createPrincipalTransferRequest(
          { schoolId: 'school-1', requestedPrincipalId: 'u-new' } as any,
          req() as any,
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('404s when the school is not in the caller tenant', async () => {
      prisma.schools.findFirst.mockResolvedValue(null);
      await expect(
        controller.createPrincipalTransferRequest(dto as any, req() as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('listPrincipalTransferRequests', () => {
    it('returns tenant-scoped requests with resolved principal names', async () => {
      prisma.principal_transfer_requests.findMany.mockResolvedValue([
        {
          id: 'r-1',
          status: 'pending',
          reason: 'Reassignment',
          effective_date: new Date('2026-07-01T00:00:00.000Z'),
          created_at: new Date('2026-06-01T00:00:00.000Z'),
          from_principal_id: 'u-from',
          to_principal_id: 'u-to',
        },
      ]);
      prisma.profiles.findMany.mockResolvedValue([
        { id: 'u-from', full_name: 'Old P', email: 'old@x.io' },
        { id: 'u-to', full_name: 'New P', email: 'new@x.io' },
      ]);

      const res = await controller.listPrincipalTransferRequests(req() as any);

      expect(prisma.principal_transfer_requests.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: 'tenant-1' } }),
      );
      expect(prisma.profiles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: { in: ['u-from', 'u-to'] }, tenant_id: 'tenant-1' },
        }),
      );
      expect(res).toEqual([
        {
          id: 'r-1',
          status: 'pending',
          reason: 'Reassignment',
          effective_date: '2026-07-01',
          created_at: '2026-06-01T00:00:00.000Z',
          from_principal: {
            id: 'u-from',
            full_name: 'Old P',
            email: 'old@x.io',
          },
          to_principal: { id: 'u-to', full_name: 'New P', email: 'new@x.io' },
        },
      ]);
    });

    it('returns an empty list (and skips the profiles lookup) with no rows', async () => {
      prisma.principal_transfer_requests.findMany.mockResolvedValue([]);

      const res = await controller.listPrincipalTransferRequests(req() as any);

      expect(res).toEqual([]);
      expect(prisma.profiles.findMany).not.toHaveBeenCalled();
    });

    it('forbids when tenant context is missing', async () => {
      await expect(async () =>
        controller.listPrincipalTransferRequests(req(null) as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('getUsageMetrics', () => {
    it('derives live counts scoped to the tenant', async () => {
      prisma.students.count.mockResolvedValue(12);
      prisma.staff.count.mockResolvedValue(3);

      const res = await controller.getUsageMetrics(req() as any);

      expect(prisma.students.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          deleted_at: null,
          current_status: 'active',
        },
      });
      expect(res).toEqual({
        studentsCount: 12,
        staffCount: 3,
        storageUsedMb: 0,
      });
    });

    it('forbids when tenant context is missing', async () => {
      await expect(async () =>
        controller.getUsageMetrics(req(null) as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('generateOverageInvoice', () => {
    const items = [
      { description: 'Extra seats', quantity: 5, unit_price: 4, amount: 20 },
    ];

    it('generates a draft invoice for the owner tenant from the JWT', async () => {
      prisma.subscription_invoices.create.mockResolvedValue({ id: 'inv-1' });
      const res = await controller.generateOverageInvoice(
        { items } as any,
        req() as any,
      );
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('tenant-1');
      expect(data.status).toBe('draft');
      expect(res).toEqual({ id: 'inv-1' });
    });

    it('forbids when tenant context is missing', async () => {
      await expect(async () =>
        controller.generateOverageInvoice({ items } as any, req(null) as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('defaults the tenant to empty string when req.user is undefined (?. branch)', async () => {
      await expect(async () =>
        controller.generateOverageInvoice({ items } as any, {} as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('listPlanInstances (R81)', () => {
    it('returns the caller-tenant plan instances, status-filtered + limit-capped', async () => {
      prisma.plan_instances.findMany.mockResolvedValue([
        { id: 'pi-1', plan_definition_id: 'pd-1' },
      ]);
      prisma.tenants.findFirst.mockResolvedValue({
        id: 'tenant-1',
        name: 'Tenant One',
        currency: 'KES',
      });
      prisma.plan_definitions.findMany.mockResolvedValue([
        {
          id: 'pd-1',
          name: 'Growth',
          monthly_price: '100.00',
          yearly_price: '1000.00',
        },
      ]);

      const res = await controller.listPlanInstances(
        req() as any,
        'active',
        '250',
      );

      expect(res).toEqual([
        {
          id: 'pi-1',
          plan_definition_id: 'pd-1',
          tenant: { id: 'tenant-1', name: 'Tenant One', currency: 'KES' },
          plan_definition: {
            id: 'pd-1',
            name: 'Growth',
            monthly_price: '100.00',
            yearly_price: '1000.00',
          },
        },
      ]);
      const arg = prisma.plan_instances.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 'tenant-1', status: 'active' });
      expect(arg.take).toBe(100); // capped from 250
    });

    it('omits the status filter when not supplied', async () => {
      prisma.plan_instances.findMany.mockResolvedValue([]);

      await controller.listPlanInstances(req() as any, undefined, undefined);

      const arg = prisma.plan_instances.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.take).toBe(100); // default
    });
  });

  describe('generateInvoice', () => {
    const dto = {
      planInstanceId: 'pi-1',
      billingPeriodStart: '2026-06-01',
      billingPeriodEnd: '2026-06-30',
    };

    it('generates a draft invoice scoped to the JWT tenant', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValue({
        monthly_price: '50',
        yearly_price: '500',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValue(null);
      prisma.subscription_invoices.create.mockResolvedValue({ id: 'inv-1' });

      const res = await controller.generateInvoice(dto as any, req() as any);

      expect(prisma.plan_instances.findFirst).toHaveBeenCalledWith({
        where: { id: 'pi-1', tenant_id: 'tenant-1' },
        select: { id: true, billing_cycle: true, plan_definition_id: true },
      });
      expect(res).toEqual({ invoiceId: 'inv-1' });
    });

    it('404s when the plan instance is not in the caller tenant', async () => {
      prisma.plan_instances.findFirst.mockResolvedValue(null);
      await expect(
        controller.generateInvoice(dto as any, req() as any),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('forbids when tenant context is missing', async () => {
      await expect(async () =>
        controller.generateInvoice(dto as any, req(null) as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
