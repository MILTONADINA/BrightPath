import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { OwnerBillingService } from './owner-billing.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

const T = 'tenant-1';

describe('OwnerBillingService', () => {
  let service: OwnerBillingService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      schools: { findFirst: jest.fn() },
      staff: { findMany: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
      students: { count: jest.fn() },
      principal_transfer_requests: {
        create: jest.fn(),
        findFirst: jest.fn(),
      },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'source-principal-role',
          role: 'principal',
          organization_id: null,
        }),
      },
      organizations: { findMany: jest.fn() },
      // Billing periods are TENANT-LOCAL calendar months (INV-TIME-001), so the
      // zone lookup must be mocked with a real IANA zone — never left absent.
      tenants: {
        findFirst: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      subscription_invoices: { create: jest.fn(), findFirst: jest.fn() },
      plan_instances: { findFirst: jest.fn() },
      plan_definitions: { findFirst: jest.fn() },
      // Invoice generation serializes the find-then-create in an advisory-locked
      // transaction; the tx client IS this mock so per-model assertions hold.
      $executeRaw: jest.fn().mockResolvedValue(0),
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'active-member' }]),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation((cb: (tx: unknown) => unknown) =>
      cb(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OwnerBillingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(OwnerBillingService);
  });

  afterEach(() => jest.clearAllMocks());

  describe('getEligiblePrincipals', () => {
    it('requires a tenant context', async () => {
      await expect(service.getEligiblePrincipals('s-1', '')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('404s when the school is not in the tenant', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce(null);
      await expect(service.getEligiblePrincipals('s-x', T)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('maps principal-eligible staff, defaulting blank profile fields', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        organization_id: 'org-1',
      });
      prisma.staff.findMany.mockResolvedValueOnce([
        { user_id: 'u-1', profiles: { full_name: 'Pat', email: 'p@x.io' } },
        { user_id: 'u-2', profiles: null },
      ]);
      const res = await service.getEligiblePrincipals('s-1', T);
      expect(res).toEqual([
        { id: 'u-1', full_name: 'Pat', email: 'p@x.io' },
        { id: 'u-2', full_name: '', email: '' },
      ]);
    });

    it('passes undefined organization_id when the school has none (?? undefined branch)', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        organization_id: null,
      });
      prisma.staff.findMany.mockResolvedValueOnce([]);
      const res = await service.getEligiblePrincipals('s-1', T);
      expect(res).toEqual([]);
      expect(prisma.staff.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ organization_id: undefined }),
        }),
      );
    });
  });

  describe('createPrincipalTransferRequest', () => {
    const dto = {
      schoolId: 's-1',
      requestedPrincipalId: 'new-1',
    } as any;

    it('requires a tenant context', async () => {
      await expect(
        service.createPrincipalTransferRequest(dto, ''),
      ).rejects.toThrow(ForbiddenException);
    });

    it('404s when the school is not in the tenant', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(NotFoundException);
    });

    it('resolves the FROM principal from the school via the staff table', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'user-9' });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'req-1',
      });
      await service.createPrincipalTransferRequest(dto, T);
      expect(prisma.staff.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          deleted_at: null,
          OR: [{ profile_id: 'profile-9' }, { user_id: 'profile-9' }],
        },
        select: { user_id: true },
      });
      const data =
        prisma.principal_transfer_requests.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: T,
        from_principal_id: 'user-9',
        to_principal_id: 'new-1',
        reason: 'Owner-initiated transfer',
        status: 'pending',
      });
      expect(data.effective_date).toBeInstanceOf(Date);
    });

    it('preserves a matching currentPrincipalId and supplied reason/date', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({
        user_id: 'cur-explicit',
      });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'req-2',
      });
      await service.createPrincipalTransferRequest(
        {
          schoolId: 's-1',
          requestedPrincipalId: 'new-1',
          currentPrincipalId: 'cur-explicit',
          reason: 'Restructure',
          effectiveDate: '2026-09-01',
        } as any,
        T,
      );
      expect(prisma.staff.findFirst).toHaveBeenCalledTimes(1);
      const data =
        prisma.principal_transfer_requests.create.mock.calls[0][0].data;
      expect(data.from_principal_id).toBe('cur-explicit');
      expect(data.reason).toBe('Restructure');
      expect(data.effective_date).toEqual(new Date('2026-09-01'));
    });

    it('rejects a client-selected source that differs from the school principal', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-authoritative-tag',
        principal_id: 'profile-authoritative-tag',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({
        user_id: 'school-principal-user-tag',
      });

      await expect(
        service.createPrincipalTransferRequest(
          { ...dto, currentPrincipalId: 'unrelated-principal-user-tag' },
          T,
        ),
      ).rejects.toThrow('Current principal no longer matches school');

      expect(prisma.principal_transfer_requests.create).not.toHaveBeenCalled();
      expect(prisma.user_roles.findFirst).not.toHaveBeenCalled();
    });

    it('rejects a deputy-principal-only source before creating a request', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'deputy-only' });
      prisma.user_roles.findFirst.mockResolvedValueOnce({
        id: 'deputy-role-row',
        role: 'deputy_principal',
        organization_id: 'org-1',
      });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'illicit-deputy-transfer-request',
      });

      await expect(
        service.createPrincipalTransferRequest(
          { ...dto, currentPrincipalId: 'deputy-only' },
          T,
        ),
      ).rejects.toThrow('Source user is not currently a principal');

      expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
      expect(prisma.user_roles.findFirst).toHaveBeenCalledTimes(1);
      expect(prisma.principal_transfer_requests.create).toHaveBeenCalledTimes(
        0,
      );
    });

    it('preserves a TVET principal as a valid transfer source', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'tvet-source' });
      prisma.user_roles.findFirst.mockResolvedValueOnce({
        id: 'tvet-role-row',
        role: 'tvet_principal',
        organization_id: 'tvet-org',
      });
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'tvet-transfer-request',
        from_principal_id: 'tvet-source',
        to_principal_id: 'new-1',
      });

      const out = await service.createPrincipalTransferRequest(
        { ...dto, currentPrincipalId: 'tvet-source' },
        T,
      );

      expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
        where: {
          user_id: 'tvet-source',
          tenant_id: T,
          role: { in: ['principal', 'tvet_principal'] },
        },
        select: { id: true, role: true, organization_id: true },
        orderBy: [{ role: 'asc' }, { created_at: 'asc' }, { id: 'asc' }],
      });
      expect(prisma.principal_transfer_requests.create).toHaveBeenCalledTimes(
        1,
      );
      expect(
        prisma.principal_transfer_requests.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: T,
        from_principal_id: 'tvet-source',
        to_principal_id: 'new-1',
        status: 'pending',
      });
      expect(out).toEqual({
        id: 'tvet-transfer-request',
        from_principal_id: 'tvet-source',
        to_principal_id: 'new-1',
      });
    });

    it('rejects a stale explicit source before membership checks', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({
        user_id: 'authoritative-source',
      });

      await expect(
        service.createPrincipalTransferRequest(
          { ...dto, currentPrincipalId: 'foreign-source' },
          T,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.$queryRaw).not.toHaveBeenCalled();
      expect(prisma.principal_transfer_requests.create).not.toHaveBeenCalled();
    });

    it('rejects a requested principal who is not active staff in the tenant', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'source-1' });
      prisma.$queryRaw
        .mockResolvedValueOnce([{ id: 'source-staff' }])
        .mockResolvedValueOnce([]);

      await expect(
        service.createPrincipalTransferRequest(
          {
            ...dto,
            currentPrincipalId: 'source-1',
            requestedPrincipalId: 'foreign-target',
          },
          T,
        ),
      ).rejects.toThrow(BadRequestException);
      expect(prisma.principal_transfer_requests.create).not.toHaveBeenCalled();
    });

    it('rejects when there is no principal to transfer from', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: null,
      });
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(BadRequestException);
    });

    it('rejects when the school principal maps to no staff user', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.createPrincipalTransferRequest(dto, T),
      ).rejects.toThrow(BadRequestException);
    });

    it('idempotent: returns the existing pending request for the same source (no second create)', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 's-1',
        principal_id: 'profile-9',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({ user_id: 'user-9' });
      prisma.principal_transfer_requests.findFirst.mockResolvedValueOnce({
        id: 'pending-existing',
      });

      const res = await service.createPrincipalTransferRequest(dto, T);

      expect(res).toEqual({ id: 'pending-existing' });
      expect(prisma.principal_transfer_requests.create).not.toHaveBeenCalled();
      const where =
        prisma.principal_transfer_requests.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({
        tenant_id: T,
        school_id: 's-1',
        from_principal_id: 'user-9',
        status: { in: ['pending', 'scheduled'] },
      });
    });

    it('returns the database winner when concurrent creates collide', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-race-tag',
        principal_id: 'profile-race-tag',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({
        user_id: 'source-race-tag',
      });
      prisma.principal_transfer_requests.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({
          id: 'winner-request-tag',
          from_principal_id: 'source-race-tag',
        });
      prisma.principal_transfer_requests.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicate open transfer', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );

      const result = await service.createPrincipalTransferRequest(dto, T);

      expect(result).toMatchObject({ id: 'winner-request-tag' });
      expect(prisma.principal_transfer_requests.create).toHaveBeenCalledTimes(
        1,
      );
      expect(
        prisma.principal_transfer_requests.findFirst.mock.calls[1][0].where,
      ).toEqual({
        tenant_id: T,
        school_id: 'school-race-tag',
        from_principal_id: 'source-race-tag',
        status: { in: ['pending', 'scheduled'] },
      });
    });

    it('serializes same-school transfer claims before the find-create decision', async () => {
      prisma.schools.findFirst.mockResolvedValueOnce({
        id: 'school-lock-tag',
        principal_id: 'profile-lock-tag',
      });
      prisma.staff.findFirst.mockResolvedValueOnce({
        user_id: 'source-lock-tag',
      });
      prisma.principal_transfer_requests.findFirst.mockResolvedValueOnce(null);
      prisma.principal_transfer_requests.create.mockResolvedValueOnce({
        id: 'request-lock-tag',
      });

      await service.createPrincipalTransferRequest(dto, T);

      expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
        prisma.principal_transfer_requests.findFirst.mock
          .invocationCallOrder[0],
      );
    });
  });

  describe('getUsageMetrics', () => {
    it('requires a tenant context', async () => {
      await expect(service.getUsageMetrics('')).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('returns live student/staff counts with storage 0', async () => {
      prisma.students.count.mockResolvedValueOnce(42);
      prisma.staff.count.mockResolvedValueOnce(7);
      const res = await service.getUsageMetrics(T);
      expect(res).toEqual({
        studentsCount: 42,
        staffCount: 7,
        storageUsedMb: 0,
      });
    });
  });

  describe('generateOverageInvoice', () => {
    const items = [
      { description: 'Extra seats', quantity: 10, unit_price: 2, amount: 20 },
      {
        description: 'SMS overage',
        quantity: 100,
        unit_price: 0.1,
        amount: 10,
      },
    ];

    it('requires a tenant context', async () => {
      await expect(
        service.generateOverageInvoice('', { items } as any),
      ).rejects.toThrow(ForbiddenException);
    });

    it('bills the owner tenant when no target tenant is given', async () => {
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-1',
      });
      await service.generateOverageInvoice(T, { items } as any);
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(T);
      expect(data.status).toBe('draft');
      expect(data.total_amount.toString()).toBe('30');
      expect(data.invoice_number).toMatch(/^OVG-/);
    });

    it('bills an in-network sub-tenant', async () => {
      // Membership is validated via the settings.parent_tenant_id linkage
      // (mirrors OwnerNetworkService.getInstitutions), not organizations.
      prisma.tenants.findFirst.mockResolvedValueOnce({ id: 'sub-1' });
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-2',
      });
      await service.generateOverageInvoice(T, {
        tenantId: 'sub-1',
        items,
      } as any);
      const where = prisma.tenants.findFirst.mock.calls[0][0].where;
      expect(where).toEqual({
        id: 'sub-1',
        settings: { path: ['parent_tenant_id'], equals: T },
      });
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe('sub-1');
    });

    it('404s when the target tenant is outside the owner network', async () => {
      prisma.tenants.findFirst.mockResolvedValueOnce(null);
      await expect(
        service.generateOverageInvoice(T, {
          tenantId: 'foreign',
          items,
        } as any),
      ).rejects.toThrow(NotFoundException);
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    });

    it('bills the TENANT-LOCAL calendar month, not the UTC one', async () => {
      // 22:00Z on 31 July is already 01:00 on 1 August in Nairobi (UTC+3).
      // Deriving the billing period from the server (UTC) instant would bill
      // the customer for July — INV-TIME-001.
      jest.useFakeTimers().setSystemTime(new Date('2026-07-31T22:00:00.000Z'));
      try {
        prisma.subscription_invoices.create.mockResolvedValueOnce({
          id: 'inv-tz',
        });
        await service.generateOverageInvoice(T, { items } as any);
        const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
        expect(data.billing_period_start.toISOString()).toBe(
          '2026-08-01T00:00:00.000Z',
        );
        expect(data.billing_period_end.toISOString()).toBe(
          '2026-08-31T00:00:00.000Z',
        );
        expect(data.invoice_number).toMatch(/^OVG-202608-/);
      } finally {
        jest.useRealTimers();
      }
    });

    it('idempotent: returns the existing draft for the same period (no create)', async () => {
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
        id: 'existing-ovg',
      });
      const result = await service.generateOverageInvoice(T, { items } as any);
      expect(result).toEqual({ id: 'existing-ovg' });
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
      const where =
        prisma.subscription_invoices.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({ tenant_id: T, status: 'draft' });
      expect(where.billing_period_start).toBeInstanceOf(Date);
      expect(where.billing_period_end).toBeInstanceOf(Date);
    });
  });

  describe('generateInvoice', () => {
    const dto = {
      planInstanceId: 'pi-1',
      billingPeriodStart: '2026-06-01',
      billingPeriodEnd: '2026-06-30',
    } as any;

    it('requires a tenant context', async () => {
      await expect(service.generateInvoice('', dto)).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('404s when the plan instance is not in the caller tenant', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce(null);
      await expect(service.generateInvoice(T, dto)).rejects.toThrow(
        NotFoundException,
      );
      expect(prisma.plan_instances.findFirst).toHaveBeenCalledWith({
        where: { id: 'pi-1', tenant_id: T },
        select: {
          id: true,
          billing_cycle: true,
          plan_definition_id: true,
          status: true,
        },
      });
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    });

    it('creates a draft invoice priced from the plan definition (monthly)', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50',
        yearly_price: '500',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-9',
      });
      prisma.tenants.findFirst.mockResolvedValueOnce({
        settings: { taxConfig: { enabled: false } },
      });

      const res = await service.generateInvoice(T, dto);
      expect(res).toEqual({ invoiceId: 'inv-9' });
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.tenant_id).toBe(T);
      expect(data.status).toBe('draft');
      expect(data.total_amount.toString()).toBe('50');
      expect(data.tax_amount.toString()).toBe('0');
      expect(data.billing_period_start).toEqual(new Date('2026-06-01'));
      expect(data.invoice_number).toMatch(/^INV-/);
      expect(data.line_items[0].plan_instance_id).toBe('pi-1');
      expect(data.line_items).toHaveLength(1);
      expect(data.plan_instance_id).toBe('pi-1');
      expect(prisma.plan_definitions.findFirst).toHaveBeenCalledWith({
        where: { id: 'pd-1', status: 'active' },
        select: { monthly_price: true, yearly_price: true },
      });
    });

    it('does not invent tax when the payer never configured one', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50.00',
        yearly_price: '500.00',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.tenants.findFirst.mockResolvedValueOnce({ settings: {} });
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-no-tax-config',
      });

      await service.generateInvoice(T, dto);

      // INV-MONEY-005: an absent settings.taxConfig must persist no statutory
      // charge and no visible tax line; the old 16% fallback failed all four.
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.amount.toString()).toBe('50');
      expect(data.tax_amount.toString()).toBe('0');
      expect(data.total_amount.toString()).toBe('50');
      expect(data.line_items).toHaveLength(1);
      expect(data.line_items[0].tax_snapshot).toMatchObject({
        enabled: false,
        rate: 0,
      });
    });

    it('uses the yearly price for annual billing cycles', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'annual',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50',
        yearly_price: '500',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-y',
      });
      prisma.tenants.findFirst.mockResolvedValueOnce({
        settings: { taxConfig: { enabled: false } },
      });

      await service.generateInvoice(T, dto);
      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.total_amount.toString()).toBe('500');
    });

    it('applies and snapshots an exclusive saved tax inside the invoice transaction', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50.00',
        yearly_price: '500.00',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.tenants.findFirst.mockResolvedValueOnce({
        settings: {
          taxConfig: {
            enabled: true,
            type: 'gst',
            rate: 16,
            includedInPrice: false,
            taxNumber: 'GRA-TAX-TAG',
            displayOnInvoice: true,
          },
        },
      });
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-tax-exclusive',
      });

      await service.generateInvoice(T, dto);

      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.amount.toString()).toBe('50');
      expect(data.tax_amount.toString()).toBe('8');
      expect(data.total_amount.toString()).toBe('58');
      expect(data.line_items).toHaveLength(2);
      expect(data.line_items[0].tax_snapshot).toMatchObject({
        type: 'gst',
        rate: 16,
        tax_number: 'GRA-TAX-TAG',
        included_in_price: false,
      });
      expect(data.line_items[1]).toMatchObject({
        description: 'GST (16%)',
        amount: '8.00',
        tax_number: 'GRA-TAX-TAG',
      });
      expect(prisma.tenants.findFirst).toHaveBeenCalledWith({
        where: { id: T },
        select: { settings: true },
      });
    });

    it('backs tax out of an inclusive price without increasing its total', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50.00',
        yearly_price: '500.00',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.tenants.findFirst.mockResolvedValueOnce({
        settings: {
          taxConfig: {
            enabled: true,
            type: 'vat',
            rate: 20,
            includedInPrice: true,
            taxNumber: 'KRA-INCLUSIVE-TAG',
            displayOnInvoice: true,
          },
        },
      });
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-tax-inclusive',
      });

      await service.generateInvoice(T, dto);

      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.amount.toString()).toBe('41.67');
      expect(data.tax_amount.toString()).toBe('8.33');
      expect(data.total_amount.toString()).toBe('50');
      expect(data.line_items).toHaveLength(2);
    });

    it('applies tax but omits the breakdown when displayOnInvoice is disabled', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50.00',
        yearly_price: '500.00',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.tenants.findFirst.mockResolvedValueOnce({
        settings: {
          taxConfig: {
            enabled: true,
            type: 'custom',
            rate: 10,
            includedInPrice: false,
            taxNumber: 'HIDDEN-TAX-TAG',
            displayOnInvoice: false,
          },
        },
      });
      prisma.subscription_invoices.create.mockResolvedValueOnce({
        id: 'inv-hidden-tax',
      });

      await service.generateInvoice(T, dto);

      const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
      expect(data.tax_amount.toString()).toBe('5');
      expect(data.total_amount.toString()).toBe('55');
      expect(data.line_items).toHaveLength(1);
      expect(data.line_items[0].tax_snapshot).toMatchObject({
        display_on_invoice: false,
        tax_number: 'HIDDEN-TAX-TAG',
      });
    });

    it('fails closed without an active plan definition and creates no invoice', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: null,
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);

      await expect(service.generateInvoice(T, dto)).rejects.toThrow(
        'Active plan definition is required',
      );
      expect(prisma.plan_definitions.findFirst).not.toHaveBeenCalled();
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    });

    it('fails closed when the linked plan definition no longer resolves', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-missing',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.plan_definitions.findFirst.mockResolvedValueOnce(null);

      await expect(service.generateInvoice(T, dto)).rejects.toThrow(
        'Active plan definition is required',
      );
      expect(prisma.plan_definitions.findFirst).toHaveBeenCalledWith({
        where: { id: 'pd-missing', status: 'active' },
        select: { monthly_price: true, yearly_price: true },
      });
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    });

    it('is idempotent: returns the existing draft without creating a duplicate', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50',
        yearly_price: '500',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-existing',
      });

      const res = await service.generateInvoice(T, dto);
      expect(res).toEqual({ invoiceId: 'inv-existing' });
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
      const where =
        prisma.subscription_invoices.findFirst.mock.calls[0][0].where;
      expect(where).toMatchObject({
        tenant_id: T,
        plan_instance_id: 'pi-1',
      });
      expect(where).not.toHaveProperty('status');
    });

    it('returns an existing paid invoice for the same plan period', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-retired-after-billing',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-paid-tagged',
        status: 'paid',
      });

      await expect(service.generateInvoice(T, dto)).resolves.toEqual({
        invoiceId: 'inv-paid-tagged',
      });
      expect(prisma.plan_definitions.findFirst).not.toHaveBeenCalled();
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
      expect(
        prisma.subscription_invoices.findFirst.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: T,
        plan_instance_id: 'pi-1',
        billing_period_start: new Date('2026-06-01'),
        billing_period_end: new Date('2026-06-30'),
      });
    });

    it('returns the unique-index winner after a concurrent create collision', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'monthly',
        plan_definition_id: 'pd-1',
      });
      prisma.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('duplicate plan period', {
          code: 'P2002',
          clientVersion: 'test',
        }),
      );
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce({
        id: 'inv-race-winner',
      });

      await expect(service.generateInvoice(T, dto)).resolves.toEqual({
        invoiceId: 'inv-race-winner',
      });
      expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: T,
          plan_instance_id: 'pi-1',
          billing_period_start: new Date('2026-06-01'),
          billing_period_end: new Date('2026-06-30'),
        },
        select: { id: true },
      });
    });

    it('rejects an unsupported stored billing cycle without creating an invoice', async () => {
      prisma.plan_instances.findFirst.mockResolvedValueOnce({
        id: 'pi-1',
        billing_cycle: 'fortnightly',
        plan_definition_id: 'pd-1',
      });
      prisma.subscription_invoices.findFirst.mockResolvedValueOnce(null);
      prisma.plan_definitions.findFirst.mockResolvedValueOnce({
        monthly_price: '50',
        yearly_price: '500',
      });

      await expect(service.generateInvoice(T, dto)).rejects.toThrow(
        'Unsupported billing cycle: fortnightly',
      );
      expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    });
  });
});
