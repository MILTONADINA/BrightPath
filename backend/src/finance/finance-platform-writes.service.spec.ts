import {
  liveOperatorGrantReads,
  tenantlessProfileReads,
} from '../auth/live-operator.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { FinancePlatformWritesService } from './finance-platform-writes.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';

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
      // INV-AUTHZ-350: the caller of the settlement paths is a tenant-less
      // principal with a live operator grant.
      ...liveOperatorGrantReads(U, 'u-1'),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: null }),
        findMany: tenantlessProfileReads().findMany,
      },
      // recordSubscriptionPayment is platform-side only: default the caller to
      // a platform_admin so the settlement paths below exercise the happy path.
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({ id: 'platform-role' }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({ id: 'al-1' }) },
      fee_profiles: { create: jest.fn().mockResolvedValue({ id: 'fp-1' }) },
      plan_catalog: {
        findUnique: jest.fn().mockResolvedValue({ id: 'p-1' }),
        update: jest.fn().mockResolvedValue({ id: 'p-1' }),
      },
      plan_definitions: { findUnique: jest.fn().mockResolvedValue(null) },
      subscription_invoices: {
        create: jest.fn().mockResolvedValue({ id: 'si-1' }),
        findFirst: jest.fn().mockResolvedValue({
          id: 'si-1',
          tenant_id: T,
          total_amount: 100,
          // FR-009: the billed unit is recorded on the invoice.
          currency: 'USD',
          status: 'pending',
        }),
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
    // Advisory locks return void, so they are effect-only (INV-CONC-037).
    prisma.$executeRaw = jest.fn().mockResolvedValue(1);
    prisma.$transaction = jest.fn((cb: any) => cb(prisma));
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinancePlatformWritesService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinancePlatformWritesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('createFeeProfile stores amount/is_mandatory in fee_structures jsonb', async () => {
    // This path takes the tenant from the caller's own profile.
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: T });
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

  const text = (first: unknown) =>
    Array.isArray(first) ? first.join('?') : (first as Prisma.Sql).sql;
  // The plan row under lock, then the in-use answer.
  const livePlan = (is_active: boolean | null = true, used?: boolean) =>
    prisma.$queryRaw.mockImplementation((first: unknown) =>
      Promise.resolve(
        text(first).includes('EXISTS')
          ? [{ used: used ?? false }]
          : [{ display_name: 'Pro', is_active }],
      ),
    );
  const remove = (id = 'p-1', tenantId: string | undefined = 't-1') =>
    service.deleteSubscriptionPlan('admin-1', tenantId, id);
  const deactivated = {
    where: { id: 'p-1' },
    data: { is_active: false, updated_at: expect.any(Date) },
  };

  it('FR-034 delete deactivates the price-list plan and audits it', async () => {
    livePlan();
    await expect(remove()).resolves.toEqual({ success: true });
    expect(prisma.plan_catalog.update).toHaveBeenCalledWith(deactivated);
    // audit_logs.tenant_id is NOT NULL: the row is attributed to the acting
    // admin's tenant, never null or a fabricated '' tenant. INV-SEC-010: the row
    // is written on the same transaction as the deactivation.
    expect(prisma.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: 't-1',
        user_id: 'admin-1',
        resource_type: 'SubscriptionPlan',
        resource_id: 'p-1',
        changes: { name: 'Pro' },
      }),
    });
    expect(text(prisma.$queryRaw.mock.calls[0][0])).toContain('FOR UPDATE');
  });

  it('FR-034 delete accepts the id of a definition', async () => {
    livePlan(null);
    prisma.plan_catalog.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'p-1' });
    prisma.plan_definitions.findUnique.mockResolvedValueOnce({ tier: 'pro' });
    await expect(remove('d-1')).resolves.toEqual({ success: true });
    expect(prisma.plan_catalog.findUnique).toHaveBeenLastCalledWith({
      where: { name: 'pro' },
      select: { id: true },
    });
    expect(prisma.plan_catalog.update).toHaveBeenCalledWith(deactivated);
  });

  it('FR-034 delete answers not found for no plan, an unassignable definition or a removed plan', async () => {
    // A lock that would answer: each refusal below comes from its own guard.
    livePlan();
    prisma.plan_catalog.findUnique.mockResolvedValue(null);
    await expect(remove('p-x')).rejects.toThrow(NotFoundException);
    prisma.plan_definitions.findUnique.mockResolvedValueOnce({ tier: 'gone' });
    await expect(remove('d-1')).rejects.toThrow(NotFoundException);
    prisma.plan_catalog.findUnique.mockResolvedValue({ id: 'p-1' });
    livePlan(false);
    await expect(remove()).rejects.toThrow(NotFoundException);
    prisma.$queryRaw.mockResolvedValue([]);
    await expect(remove()).rejects.toThrow(NotFoundException);
    expect(prisma.plan_catalog.update).not.toHaveBeenCalled();
  });

  it('FR-034 delete is refused while the plan is held or an unpaid invoice targets it', async () => {
    const inUse = { response: { code: 'FINANCE.SUBSCRIPTION_PLAN.IN_USE' } };
    livePlan(true, true);
    await expect(remove()).rejects.toMatchObject(inUse);
    const statement = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(statement.sql).toContain('FROM public.tenant_subscription');
    expect(statement.sql).toContain('FROM public.subscription_invoices');
    expect(statement.sql).toContain(
      "NOT IN ('paid', 'cancelled', 'void', 'refunded')",
    );
    expect(statement.values).toEqual(['p-1', 'p-1']);
    // No answer is not a free plan.
    prisma.$queryRaw.mockReset();
    prisma.$queryRaw
      .mockResolvedValueOnce([{ display_name: 'Pro', is_active: true }])
      .mockResolvedValueOnce([]);
    await expect(remove()).rejects.toMatchObject(inUse);
    expect(prisma.plan_catalog.update).not.toHaveBeenCalled();
  });

  it('fails the plan delete when its audit row cannot be written (INV-SEC-010)', async () => {
    livePlan();
    prisma.audit_logs.create.mockRejectedValueOnce(new Error('audit down'));
    await expect(remove()).rejects.toThrow('audit down');
  });

  it('deletes a global plan without fabricating tenant audit attribution', async () => {
    livePlan();
    await expect(
      service.deleteSubscriptionPlan('admin-1', undefined, 'p-1'),
    ).resolves.toEqual({ success: true });
    expect(prisma.plan_catalog.update).toHaveBeenCalledWith(deactivated);
    expect(prisma.audit_logs.create).not.toHaveBeenCalled();
  });

  it('createTenantInvoice builds a subscription invoice for the tenant', async () => {
    const res = await service.createTenantInvoice(
      'tenant-9',
      {
        amount: 100,
        description: 'June',
        due_date: '2026-07-15',
        clientRequestId: '11111111-1111-4111-8111-111111111111',
      },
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
    expect(data.line_items[0]).toEqual({
      description: 'June',
      amount: 100,
      client_request_id: '11111111-1111-4111-8111-111111111111',
    });
    expect(data.due_date).toBeInstanceOf(Date);
  });

  it('createTenantInvoice keeps distinct same-millisecond logical operations distinct', async () => {
    const stamp = 1_700_000_000_000;
    const dto = {
      amount: 100,
      description: 'June',
      due_date: '2026-07-15',
      clientRequestId: '22222222-2222-4222-8222-222222222222',
    };
    await service.createTenantInvoice('tenant-9', dto, stamp);
    await service.createTenantInvoice(
      'tenant-9',
      {
        ...dto,
        clientRequestId: '44444444-4444-4444-8444-444444444444',
      },
      stamp,
    );
    const a =
      prisma.subscription_invoices.create.mock.calls[0][0].data.invoice_number;
    const b =
      prisma.subscription_invoices.create.mock.calls[1][0].data.invoice_number;
    expect(a).not.toBe(b);
  });

  it('replays the same client invoice operation after database arbitration', async () => {
    const requestId = '55555555-5555-4555-8555-555555555555';
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        id: 'si-existing',
        amount: '100.00',
        due_date: new Date('2026-07-15T00:00:00.000Z'),
        line_items: [
          {
            description: 'June',
            amount: '100.00',
            client_request_id: requestId,
          },
        ],
      },
    ]);

    await expect(
      service.createTenantInvoice(
        'tenant-9',
        {
          amount: 100,
          description: 'June',
          due_date: '2026-07-15',
          clientRequestId: requestId,
        },
        1_700_000_000_000,
      ),
    ).resolves.toEqual({ invoiceId: 'si-existing' });
    expect(prisma.subscription_invoices.create).not.toHaveBeenCalled();
    const lockSql = prisma.$executeRaw.mock.calls[0][0].strings.join(' ');
    expect(lockSql).toContain('pg_advisory_xact_lock');
  });

  it('rejects an invoice operation id reused for different effect-bearing input', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        id: 'si-existing',
        amount: '99.00',
        due_date: new Date('2026-07-15T00:00:00.000Z'),
        line_items: [{ description: 'Other' }],
      },
    ]);
    await expect(
      service.createTenantInvoice(
        'tenant-9',
        {
          amount: 100,
          description: 'June',
          due_date: '2026-07-15',
          clientRequestId: '66666666-6666-4666-8666-666666666666',
        },
        1_700_000_000_000,
      ),
    ).rejects.toThrow('different invoice intent');
  });

  it('stores a Nairobi subscription period as its local @db.Date day', async () => {
    prisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    await service.createTenantInvoice(
      'tenant-9',
      {
        amount: 100,
        description: 'September',
        due_date: '2026-09-15',
        clientRequestId: '33333333-3333-4333-8333-333333333333',
      },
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
      method: 'bank_transfer',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    // invoice asserted in the caller's tenant
    expect(prisma.subscription_invoices.findFirst).toHaveBeenCalledWith({
      where: { id: 'si-1', tenant_id: T },
      select: { id: true, total_amount: true, currency: true, status: true },
    });
    const pay = prisma.subscription_payments.create.mock.calls[0][0].data;
    expect(pay).toMatchObject({
      tenant_id: T,
      invoice_id: 'si-1',
      amount: 100,
      currency: 'USD',
      payment_method: 'bank_transfer',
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
      status: 'pending',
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
      status: 'pending',
    });
    prisma.subscription_payments.groupBy.mockResolvedValue([
      { currency: 'USD', _sum: { amount: 90 } },
    ]);

    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 20,
        method: 'cash',
        transactionId: 'CASH-OVER-BALANCE',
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
      status: 'pending',
    });
    prisma.subscription_payments.groupBy.mockResolvedValue([
      { currency: 'USD', _sum: { amount: 5 } },
    ]);

    await expect(
      service.recordSubscriptionPayment(U, 'si-kes', {
        amount: 1000,
        method: 'cash',
        transactionId: 'CASH-WRONG-CURRENCY',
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
      transactionId: 'CASH-PARTIAL',
    });
    const upd = prisma.subscription_invoices.updateMany.mock.calls[0][0];
    expect(upd.data.status).toBe('partial');
    expect(upd.data.paid_at).toBeNull();
  });

  it('forbids a new settlement against an unpayable cancelled invoice', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      id: 'si-1',
      tenant_id: T,
      total_amount: 100,
      currency: 'USD',
      status: 'cancelled',
    });
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 10,
        method: 'cash',
        transactionId: 'CANCELLED-INVOICE',
      }),
    ).rejects.toThrow(/cancelled subscription invoice/);
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  it('recordSubscriptionPayment 404s for an unknown invoice id', async () => {
    prisma.subscription_invoices.findFirst.mockResolvedValue(null);
    await expect(
      service.recordSubscriptionPayment(U, 'si-x', {
        amount: 10,
        method: 'cash',
        transactionId: 'CASH-MISSING-INVOICE',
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
        tenant_id: null,
        organization_id: null,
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
      transactionId: 'BANK-SUPER-ADMIN',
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
    // The authority read sees the tenant-less operator; any later profile
    // read answers another tenant, which must not reach the payment.
    prisma.profiles.findUnique
      .mockResolvedValue({ tenant_id: 'other-tenant' })
      .mockResolvedValueOnce({ tenant_id: null });
    await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'bank',
      transactionId: 'BANK-TENANT-DERIVATION',
    });
    expect(
      prisma.subscription_payments.create.mock.calls[0][0].data,
    ).toMatchObject({ tenant_id: T, invoice_id: 'si-1' });
  });

  it('recordSubscriptionPayment dedups a repeat transactionId — no 2nd row, no double-count', async () => {
    // A double-click / retry: an existing completed payment for TX-9 is found.
    prisma.subscription_payments.findFirst.mockResolvedValue({
      id: 'sp-1',
      status: 'completed',
      amount: 100,
      currency: 'USD',
      payment_method: 'card',
    });
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'card',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    // the natural key drives the dedup read
    expect(prisma.subscription_payments.findFirst).toHaveBeenCalledWith({
      where: {
        tenant_id: T,
        invoice_id: 'si-1',
        payment_reference: 'TX-9',
      },
      select: {
        id: true,
        status: true,
        amount: true,
        currency: true,
        payment_method: true,
      },
    });
    // no duplicate money row inserted, no phantom-overpayment re-aggregate
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
    expect(prisma.subscription_payments.aggregate).not.toHaveBeenCalled();
    expect(prisma.subscription_invoices.updateMany).not.toHaveBeenCalled();
  });

  it('does not suppress a distinct same-amount payment by time window', async () => {
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 40,
      method: 'cash',
      transactionId: 'CASH-DISTINCT-OPERATION',
    });
    expect(res).toEqual({ paymentId: 'sp-1' });
    const where = prisma.subscription_payments.findFirst.mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: T,
      invoice_id: 'si-1',
      payment_reference: 'CASH-DISTINCT-OPERATION',
    });
    expect(prisma.subscription_payments.create).toHaveBeenCalledTimes(1);
  });

  it('recordSubscriptionPayment returns the prior row when a concurrent insert loses the unique-index race (P2002)', async () => {
    // dedup read misses (concurrent), insert loses the race → P2002.
    prisma.subscription_payments.findFirst
      .mockResolvedValueOnce(null) // in-transaction dedup read
      .mockResolvedValueOnce({
        id: 'sp-winner',
        status: 'completed',
        amount: 100,
        currency: 'USD',
        payment_method: 'card',
      }); // post-catch ref lookup
    prisma.subscription_payments.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    const res = await service.recordSubscriptionPayment(U, 'si-1', {
      amount: 100,
      method: 'card',
      transactionId: 'TX-9',
    });
    expect(res).toEqual({ paymentId: 'sp-winner' });
  });

  it('never reports a pending unique-collision winner as completed', async () => {
    prisma.subscription_payments.findFirst.mockResolvedValue({
      id: 'sp-pending',
      status: 'pending',
      amount: 100,
      currency: 'USD',
      payment_method: 'card',
    });
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 100,
        method: 'card',
        transactionId: 'TX-PENDING',
      }),
    ).rejects.toThrow('has not completed');
    expect(prisma.subscription_payments.create).not.toHaveBeenCalled();
  });

  it('rejects reuse of a transaction id for a different payment intent', async () => {
    prisma.subscription_payments.findFirst.mockResolvedValue({
      id: 'sp-other',
      status: 'completed',
      amount: 99,
      currency: 'USD',
      payment_method: 'card',
    });
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 100,
        method: 'card',
        transactionId: 'TX-REUSED',
      }),
    ).rejects.toThrow('different payment intent');
  });

  it('rejects impossible M-Pesa currency and fractional-unit combinations', async () => {
    await expect(
      service.recordSubscriptionPayment(U, 'si-1', {
        amount: 100,
        method: 'mpesa',
        transactionId: 'MPESA-USD',
      }),
    ).rejects.toThrow('require KES');
    prisma.subscription_invoices.findFirst.mockResolvedValue({
      id: 'si-kes',
      tenant_id: T,
      total_amount: 1000,
      currency: 'KES',
      status: 'pending',
    });
    await expect(
      service.recordSubscriptionPayment(U, 'si-kes', {
        amount: 10.5,
        method: 'mpesa',
        transactionId: 'MPESA-FRACTION',
      }),
    ).rejects.toThrow('whole KES units');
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
      return Promise.resolve({
        id: 'si-1',
        tenant_id: T,
        total_amount: 100,
        currency: 'USD',
        status: 'pending',
      });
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
