import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinancePlatformWritesService', () => {
  let service: FinancePlatformWritesService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      // recordSubscriptionPayment is platform-side only: default the caller to
      // a platform_admin so the settlement paths below exercise the happy path.
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'platform-role' }),
      },
      fee_profiles: { create: jest.fn().mockResolvedValue({ id: 'fp-1' }) },
      subscription_plans: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'p-1', tenant_id: T, name: 'Pro' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_invoices: {
        create: jest.fn().mockResolvedValue({ id: 'si-1' }),
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'si-1', tenant_id: T, total_amount: 100 }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      subscription_payments: {
        create: jest.fn().mockResolvedValue({ id: 'sp-1' }),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 100 } }),
        groupBy: jest.fn().mockResolvedValue([]),
        // No prior payment by default → dedup guard is a no-op unless overridden.
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    // settleSubscriptionPayment takes a FOR UPDATE row lock on the invoice
    // before recomputing coverage (see subscription-invoice-lock.helper) — two
    // concurrent partials otherwise each miss the other's insert and leave a
    // fully-covered invoice 'partial' forever.
    prisma.$queryRaw = jest.fn().mockResolvedValue([]);
    prisma.$transaction = jest.fn((cb: any) => cb(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformWritesService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();
    service = module.get(FinancePlatformWritesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('createFeeProfile stores amount/is_mandatory in fee_structures jsonb', async () => {
    await service.createFeeProfile(U, {
      name: 'Tuition',
      amount: 15000,
      is_mandatory: true,
      school_id: 'sc-1',
    });
    const data = prisma.fee_profiles.create.mock.calls[0][0].data;
    expect(data).toMatchObject({ tenant_id: T, name: 'Tuition' });
    expect(data.fee_structures[0]).toEqual({
      amount: 15000,
      is_mandatory: true,
      school_id: 'sc-1',
    });
  });

  it('createFeeProfile throws Forbidden without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(
      service.createFeeProfile(U, { name: 'x', amount: 1 }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('deleteSubscriptionPlan deletes + audits, 404s when absent', async () => {
    expect(await service.deleteSubscriptionPlan('admin-1', 'p-1')).toEqual({
      success: true,
    });
    expect(prisma.subscription_plans.deleteMany).toHaveBeenCalledWith({
      where: { id: 'p-1' },
    });
    prisma.subscription_plans.findUnique.mockResolvedValueOnce(null);
    await expect(
      service.deleteSubscriptionPlan('admin-1', 'p-x'),
    ).rejects.toThrow(NotFoundException);
  });

  it('createTenantInvoice builds a subscription invoice for the tenant', async () => {
    const res = await service.createTenantInvoice(
      'tenant-9',
      { amount: 100, description: 'June', due_date: '2026-07-15' },
      1_700_000_000_000,
    );
    expect(res).toEqual({ invoiceId: 'si-1' });
    const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: 'tenant-9',
      amount: 100,
      total_amount: 100,
      status: 'pending',
    });
    // High-entropy number (UUID-derived suffix) — same-ms creates never collide.
    expect(data.invoice_number).toMatch(/^SUB-[0-9A-Z]+-[0-9A-F]{12}$/);
    expect(data.line_items[0]).toEqual({ description: 'June', amount: 100 });
    expect(data.due_date).toBeInstanceOf(Date);
  });

  it('createTenantInvoice mints distinct numbers for same-millisecond invoices', async () => {
    const stamp = 1_700_000_000_000;
    const dto = { amount: 100, description: 'June', due_date: '2026-07-15' };
    await service.createTenantInvoice('tenant-9', dto, stamp);
    await service.createTenantInvoice('tenant-9', dto, stamp);
    const a =
      prisma.subscription_invoices.create.mock.calls[0][0].data.invoice_number;
    const b =
      prisma.subscription_invoices.create.mock.calls[1][0].data.invoice_number;
    expect(a).not.toBe(b);
  });

  it('stores a Nairobi subscription period as its local @db.Date day', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    await service.createTenantInvoice(
      'tenant-9',
      { amount: 100, description: 'September', due_date: '2026-09-15' },
      Date.parse('2026-08-31T22:30:00.000Z'),
    );

    const data = prisma.subscription_invoices.create.mock.calls[0][0].data;
    expect(data.billing_period_start).toEqual(
      new Date('2026-09-01T00:00:00.000Z'),
    );
  });

  it('recordSubscriptionPayment writes a tenant-scoped payment + settles a fully-covered invoice', async () => {
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'mpesa',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    // invoice asserted in the caller's tenant
    expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
      where: { id: 'si-1', tenant_id: T },
      select: { id: true, total_amount: true, currency: true },
    });
    const pay = prisma.subscription_payments.create.mock.calls[0][0].data;
    expect(pay).toMatchObject({
      tenant_id: T,
      invoice_id: 'si-1',
      amount: 100,
      currency: 'USD',
      payment_method: 'mpesa',
      payment_reference: 'TX-9',
      status: 'completed',
    });
    // fully covered → invoice flips to paid with a paid_at stamp
    const upd = prisma.subscription_invoices.updateMany.mock.calls[0][0];
    expect(upd.where).toEqual({ id: 'si-1', tenant_id: T });
    expect(upd.data.status).toBe('paid');
    expect(upd.data.paid_at).toBeInstanceOf(Date);
  });

  it('derives the payment currency from a non-USD subscription invoice', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      id: 'si-kes',
      tenant_id: T,
      total_amount: 1000,
      currency: 'KES',
    });
    prisma.subscription_payments.aggregate.mockResolvedValue({
      _sum: { amount: 1000 },
    });

    await service.recordSubscriptionPayment(U, 'si-kes', {
      amount: 1000,
      method: 'mpesa',
      transactionId: 'KES-1',
    });

    expect(
      prisma.subscription_payments.create.mock.calls[0][0].data,
    ).toMatchObject({ invoice_id: 'si-kes', amount: 1000, currency: 'KES' });
    expect(
      prisma.subscription_payments.aggregate.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: T,
      invoice_id: 'si-kes',
      status: 'completed',
      currency: 'KES',
    });
  });

  it('rejects an amount above the remaining subscription invoice balance', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      id: 'si-1',
      tenant_id: T,
      total_amount: 100,
      currency: 'USD',
    });
    prisma.subscription_payments.groupBy.mockResolvedValue([
      { currency: 'USD', _sum: { amount: 90 } },
    ]);

    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 20,
        method: 'cash',
      }),
    ).rejects.toThrow('exceeds subscription invoice balance 10.00');
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('rejects existing payments whose currency differs from the invoice', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      id: 'si-kes',
      tenant_id: T,
      total_amount: 1000,
      currency: 'KES',
    });
    prisma.subscription_payments.groupBy.mockResolvedValue([
      { currency: 'USD', _sum: { amount: 5 } },
    ]);

    await expect(
      service.recordSubscriptionPayment(U, 'si-kes', {
        amount: 1000,
        method: 'cash',
      }),
    ).rejects.toThrow('USD payment cannot settle a KES subscription invoice');
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  it('recordSubscriptionPayment marks the invoice partial when not fully covered', async () => {
    prisma.subscription_payments.aggregate.mockResolvedValue({
      _sum: { amount: 40 },
    });
    await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 40,
      method: 'cash',
    });
    const upd = prisma.subscription_invoices.updateMany.mock.calls[0][0];
    expect(upd.data.status).toBe('partial');
    expect(upd.data.paid_at).toBeNull();
  });

  it('recordSubscriptionPayment 404s for an unknown invoice id', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue(null);
    await expect(
      service.recordSubscriptionPayment(U, 'si-x', {
        amount: 10,
        method: 'cash',
      }),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  // REWRITTEN STRICTER: the old test ("throws Forbidden without a tenant")
  // encoded the vulnerable contract in which the BILLED tenant's own
  // ADMIN/FINANCE could settle the platform's invoice to them with a
  // fabricated payment. The contract is now platform-side only.
  it('recordSubscriptionPayment DENIES tenant-side roles (admin/finance) — a tenant cannot self-settle the platform invoice billed to them', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 100,
        method: 'mpesa',
        transactionId: 'TX-FAKE',
      }),
    ).rejects.toThrow(ForbiddenException);
    // Denied BEFORE any money write or settlement recompute.
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
    // The gate keys on the caller's OWN role rows.
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: U,
        role: {
          in: ['platform_admin', 'super_admin'],
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });
  });

  it('recordSubscriptionPayment accepts the legacy super_admin alias (normalizes to platform_admin)', async () => {
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'super-admin-role' });
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'bank',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          role: expect.objectContaining({
            in: expect.arrayContaining(['super_admin']),
          }),
        }),
      }),
    );
  });

  it('recordSubscriptionPayment stamps the payment with the tenant BILLED on the invoice, not the caller profile', async () => {
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'other-tenant' });
    await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'bank',
    });
    expect(
      prisma.subscription_payments.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: T, invoice_id: 'si-1' });
  });

  it('recordSubscriptionPayment dedups a repeat transactionId — no 2nd row, no double-count', async () => {
    // A double-click / retry: an existing completed payment for TX-9 is found.
    prisma.subscription_payments.findFirst.mockResolvedValue({ id: 'sp-1' });
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'mpesa',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    // the natural key drives the dedup read
    expect(prisma.subscription_payments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        invoice_id: 'si-1',
        status: 'completed',
        payment_reference: 'TX-9',
      },
      select: { id: true },
    });
    // no duplicate money row inserted, no phantom-overpayment re-aggregate
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
    expect(prisma.subscription_payments.aggregate).not.toHaveBeenCalled();
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('recordSubscriptionPayment dedups a windowed identical amount when no transactionId', async () => {
    prisma.subscription_payments.findFirst.mockResolvedValue({ id: 'sp-1' });
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 40,
      method: 'cash',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    const where = prisma.subscription_payments.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      tenant_id: T,
      invoice_id: 'si-1',
      status: 'completed',
      amount: 40,
    });
    expect(where.processed_at.gte).toBeInstanceOf(Date);
    expect(where.payment_reference).toBeUndefined();
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  it('recordSubscriptionPayment returns the prior row when a concurrent insert loses the unique-index race (P2002)', async () => {
    // dedup read misses (concurrent), insert loses the race → P2002.
    prisma.subscription_payments.findFirst
      .mockResolvedValueOnce(null) // in-transaction dedup read
      .mockResolvedValueOnce({ id: 'sp-winner' }); // post-catch ref lookup
    prisma.subscription_payments.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'mpesa',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-winner' });
  });

  // A lock taken AFTER the coverage read serializes nothing: the aggregate has
  // already observed the stale payment set by then. Assert the ordering, not
  // merely that a lock happened.
  it('locks the invoice row BEFORE reading it for settlement', async () => {
    const order: string[] = [];
    prisma.$queryRaw = jest.fn(() => {
      order.push('lock');
      return Promise.resolve([]);
    });
    prisma.subscription_invoices.findFirst = jest.fn(() => {
      order.push('read');
      return Promise.resolve({ id: 'si-1', tenant_id: T, total_amount: 100 });
    });
    prisma.subscription_payments.aggregate = jest.fn(() => {
      order.push('aggregate');
      return Promise.resolve({ _sum: { amount: 100 } });
    });

    await service.recordSubscriptionPayment('u-1', 'si-1', {
      amount: 100,
      method: 'card',
      transactionId: 'TX-ORDER',
    } as any);

    // recordSubscriptionPayment does an OUTER read first to resolve the tenant
    // billed on the invoice; that one legitimately precedes the lock. What
    // matters is that inside the settlement transaction the lock precedes both
    // the invoice read it settles from and the coverage aggregate.
    expect(order.indexOf('lock')).toBeLessThan(order.indexOf('aggregate'));
    expect(order.indexOf('lock')).toBeLessThan(order.lastIndexOf('read'));
    const sql = (prisma.$queryRaw as jest.Mock).mock.calls[0][0];
    expect(JSON.stringify(sql.strings)).toMatch(/FOR UPDATE/i);
  });
});
