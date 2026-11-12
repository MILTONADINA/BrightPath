import { Test, TestingModule } from '@nestjs/testing';
import { FinanceSubscriptionsService } from './finance-subscriptions.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('FinanceSubscriptionsService', () => {
  let service: FinanceSubscriptionsService;
  let prisma: any;

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      subscription_invoices: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      subscription_payments: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      plan_instances: { findMany: jest.fn().mockResolvedValue([]) },
      plan_definitions: { findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceSubscriptionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceSubscriptionsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('listInvoices maps total_amount → amount + paid_at → paid_date', async () => {
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        tenant_id: T,
        amount: 90,
        total_amount: 100,
        status: 'paid',
        due_date: null,
        paid_at: new Date(0),
        created_at: null,
      },
    ]);
    const res = await service.listInvoices(U);
    expect(res[0]).toMatchObject({
      id: 'i1',
      amount: '100.00',
      status: 'paid',
    });
    expect(res[0].paid_date).toBeInstanceOf(Date);
    expect(prisma.subscription_invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ omit: { plan_instance_id: true } }),
    );
  });

  it('invoiceDto exposes created_at and the billing period (Date/Period columns)', async () => {
    // These three were omitted from the DTO, so the portal Billing Dashboard's
    // "Date" and "Period" columns rendered a permanent "-" for every invoice
    // while the data existed on the row.
    //
    // Note the type split, which the client must respect: created_at is
    // @db.Timestamptz (a real instant) while billing_period_start/end are
    // @db.Date (calendar days) — projecting the latter through a timezone is
    // the defect just fixed across six portal screens.
    const created = new Date('2026-08-15T09:30:00.000Z');
    const periodStart = new Date('2026-08-01T00:00:00.000Z');
    const periodEnd = new Date('2026-08-31T00:00:00.000Z');
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i-period',
        tenant_id: T,
        invoice_number: 'SUB-0007',
        amount: 100,
        total_amount: 100,
        currency: 'KES',
        status: 'pending',
        due_date: new Date('2026-09-01T00:00:00.000Z'),
        paid_at: null,
        created_at: created,
        billing_period_start: periodStart,
        billing_period_end: periodEnd,
      },
    ]);

    const [dto] = await service.listInvoices(U);

    expect(dto.created_at).toEqual(created);
    expect(dto.billing_period_start).toEqual(periodStart);
    expect(dto.billing_period_end).toEqual(periodEnd);
    // Fields that already worked must not regress.
    expect(dto).toMatchObject({ invoice_number: 'SUB-0007', currency: 'KES' });
  });

  it('invoiceDto exposes invoice_number on both list and upcoming rows', async () => {
    // The portal Billing Dashboard renders an "Invoice" column from this field;
    // while the DTO omitted it, every row showed a blank invoice reference.
    const row = {
      id: 'i3',
      tenant_id: T,
      invoice_number: 'SUB-INV-0042',
      amount: 10,
      total_amount: 120,
      status: 'pending',
      due_date: new Date('2026-08-01T00:00:00.000Z'),
      paid_at: null,
      created_at: null,
    };
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([row]);
    const listed = await service.listInvoices(U);
    expect(listed[0].invoice_number).toBe('SUB-INV-0042');
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([row]);
    const upcoming = await service.upcomingInvoices(U, 7);
    expect(upcoming[0].invoice_number).toBe('SUB-INV-0042');
    expect(upcoming[0].amount).toBe('120.00');
  });

  it('invoiceDto preserves the denomination and never defaults a null platform currency (FR-009)', async () => {
    // A missing currency on the wire made a real KES subscription invoice look
    // like a dollar debt in both invoice tables on the Billing Dashboard.
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i-kes',
        tenant_id: T,
        invoice_number: 'SUB-KES-1',
        amount: 1000,
        total_amount: 1160,
        currency: 'KES',
        status: 'pending',
        due_date: new Date('2026-08-01T00:00:00.000Z'),
        paid_at: null,
        created_at: null,
      },
      {
        id: 'i-default',
        tenant_id: T,
        invoice_number: 'SUB-USD-1',
        amount: 10,
        total_amount: 10,
        currency: null,
        status: 'pending',
        due_date: new Date('2026-08-02T00:00:00.000Z'),
        paid_at: null,
        created_at: null,
      },
    ]);

    const result = await service.listInvoices(U);

    expect(result.map(({ id, currency }) => ({ id, currency }))).toEqual([
      { id: 'i-kes', currency: 'KES' },
      // An unrecorded unit stays explicitly unknown; USD is never assumed.
      { id: 'i-default', currency: null },
    ]);
  });

  it('upcomingInvoices filters terminal statuses within the day window', async () => {
    await service.upcomingInvoices(U, 15);
    const where =
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0].where;
    expect(where.status).toEqual({
      notIn: ['paid', 'cancelled', 'void', 'refunded'],
    });
    expect(where.due_date.gte).toBeInstanceOf(Date);
    expect(where.due_date.lte).toBeInstanceOf(Date);
  });

  it('returns only net, nonterminal upcoming subscription obligations', async () => {
    const due = new Date('2026-08-15T00:00:00.000Z');
    const rows = [
      {
        id: 'partial',
        tenant_id: T,
        invoice_number: 'PARTIAL-1',
        amount: '500.00',
        total_amount: '500.00',
        currency: 'USD',
        status: 'partial',
        due_date: due,
        paid_at: null,
        created_at: due,
      },
      {
        id: 'cancelled',
        tenant_id: T,
        invoice_number: 'CANCELLED-1',
        amount: '500.00',
        total_amount: '500.00',
        currency: 'USD',
        status: 'cancelled',
        due_date: due,
        paid_at: null,
        created_at: due,
      },
      {
        id: 'refunded',
        tenant_id: T,
        invoice_number: 'REFUNDED-1',
        amount: '500.00',
        total_amount: '500.00',
        currency: 'USD',
        status: 'refunded',
        due_date: due,
        paid_at: null,
        created_at: due,
      },
    ];
    prisma.subscription_invoices.findMany.mockImplementationOnce(
      ({
        where,
      }: {
        where: { status: { not?: string; notIn?: string[] } };
      }) => {
        const excluded = new Set(
          where.status.notIn ?? (where.status.not ? [where.status.not] : []),
        );
        return Promise.resolve(rows.filter((row) => !excluded.has(row.status)));
      },
    );
    prisma.subscription_payments.groupBy.mockResolvedValueOnce([
      {
        invoice_id: 'partial',
        currency: null,
        _sum: { amount: '100.00' },
      },
      {
        invoice_id: 'partial',
        currency: 'USD',
        _sum: { amount: '300.00' },
      },
      {
        invoice_id: 'partial',
        currency: 'KES',
        _sum: { amount: '250.00' },
      },
    ]);

    const result = await service.upcomingInvoices(U, 30);

    // FR-009: only same-unit (USD) coverage nets the obligation; a payment
    // with no recorded unit and a KES payment cover nothing (500 - 300).
    expect(result).toEqual([
      expect.objectContaining({
        id: 'partial',
        amount: '200.00',
        currency: 'USD',
      }),
    ]);
    expect(
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0].where.status,
    ).toEqual({ notIn: ['paid', 'cancelled', 'void', 'refunded'] });
    expect(prisma.subscription_payments.groupBy).toHaveBeenCalledWith({
      by: ['invoice_id', 'currency'],
      where: {
        tenant_id: T,
        invoice_id: { in: ['partial'] },
        status: 'completed',
      },
      _sum: { amount: true },
    });
  });

  it('upcomingInvoices lower bound is start-of-today (UTC midnight) so an invoice due TODAY is INCLUDED', async () => {
    // Locks the @db.Date off-by-one fix: a `new Date()` lower bound at the
    // current instant (14:30Z) would DROP an invoice whose due_date is today's
    // 00:00Z. startOfTenantLocalDay pins gte to tenant-local midnight.
    await service.upcomingInvoices(U, 30);
    const where =
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0].where;
    const gte: Date = where.due_date.gte;
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(gte.getUTCSeconds()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
    // An invoice with due_date == today's UTC midnight passes the lower bound.
    const todayMidnight = new Date(
      new Intl.DateTimeFormat('en-CA', { timeZone: 'UTC' }).format(new Date()),
    );
    expect(todayMidnight.getTime()).toBeGreaterThanOrEqual(gte.getTime());
    // Upper bound extended to end-of-day so the final window day is inclusive.
    const lte: Date = where.due_date.lte;
    expect(lte.getUTCHours()).toBe(23);
    expect(lte.getUTCMilliseconds()).toBe(999);
  });

  it('listPayments maps payment_method→method + reference→transaction_id + filters status', async () => {
    const createdAt = new Date('2026-01-31T23:58:00.000Z');
    const processedAt = new Date('2026-02-01T00:02:00.000Z');
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        invoice_id: 'i1',
        tenant_id: T,
        amount: 50,
        currency: 'GHS',
        payment_method: 'card',
        payment_reference: 'tx_1',
        status: 'completed',
        processed_at: processedAt,
        created_at: createdAt,
      },
    ]);
    const res = await service.listPayments(U, 'completed');
    expect(res[0]).toMatchObject({
      method: 'card',
      transaction_id: 'tx_1',
      amount: '50.00',
      currency: 'GHS',
      processed_at: processedAt,
      created_at: createdAt,
    });
    expect(
      prisma.subscription_payments.findMany.mock.calls.at(-1)[0].where,
    ).toMatchObject({ tenant_id: T, status: 'completed' });
  });

  it('listPlanInstances resolves plan_name from plan_definitions', async () => {
    prisma.plan_instances.findMany.mockResolvedValueOnce([
      {
        id: 'pi1',
        tenant_id: T,
        plan_definition_id: 'pd1',
        status: 'active',
        started_at: null,
        expires_at: null,
      },
    ]);
    prisma.plan_definitions.findMany.mockResolvedValueOnce([
      { id: 'pd1', name: 'Pro' },
    ]);
    const res = await service.listPlanInstances(U);
    expect(res[0]).toMatchObject({
      plan_id: 'pd1',
      plan_name: 'Pro',
      status: 'active',
    });
  });

  it('billingHistory merges invoices + payments with a running balance, newest first', async () => {
    prisma.subscription_invoices.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { total_amount: 100 } },
    ]);
    prisma.subscription_payments.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { amount: 40 } },
    ]);
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i1',
        tenant_id: T,
        invoice_number: 'INV1',
        total_amount: 100,
        currency: 'USD',
        created_at: new Date(1000),
      },
    ]);
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        tenant_id: T,
        payment_reference: 'tx1',
        amount: 40,
        currency: 'USD',
        created_at: new Date(2000),
      },
    ]);
    const res = await service.billingHistory(U);
    // newest first: payment then invoice
    expect(res[0]).toMatchObject({
      type: 'payment',
      amount: '40.00',
      balance_after: '60.00',
      currency: 'USD',
    });
    expect(res[1]).toMatchObject({
      type: 'invoice',
      amount: '100.00',
      balance_after: '100.00',
      currency: 'USD',
    });
  });

  it('billingHistory excludes pending and failed payment attempts from rows and balances', async () => {
    const completed = {
      id: 'completed-payment',
      tenant_id: T,
      payment_reference: 'SETTLED',
      amount: 40,
      currency: 'USD',
      status: 'completed',
      created_at: new Date(2000),
    };
    const attempts = [
      completed,
      {
        ...completed,
        id: 'pending-payment',
        payment_reference: 'PENDING',
        amount: 70,
        status: 'pending',
        created_at: new Date(3000),
      },
      {
        ...completed,
        id: 'failed-payment',
        payment_reference: 'FAILED',
        amount: 90,
        status: 'failed',
        created_at: new Date(4000),
      },
    ];
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'invoice',
        tenant_id: T,
        invoice_number: 'INV-SETTLEMENT',
        total_amount: 100,
        currency: 'USD',
        created_at: new Date(1000),
      },
    ]);
    prisma.subscription_invoices.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { total_amount: 100 } },
    ]);
    // Let each mock honour the predicate it receives. With the HEAD helper,
    // status is absent and all gateway attempts leak into the history/total.
    prisma.subscription_payments.findMany.mockImplementationOnce(
      ({ where }: { where: { status?: string } }) =>
        Promise.resolve(where.status === 'completed' ? [completed] : attempts),
    );
    prisma.subscription_payments.groupBy.mockImplementationOnce(
      ({ where }: { where: { status?: string } }) =>
        Promise.resolve([
          {
            currency: 'USD',
            _sum: { amount: where.status === 'completed' ? 40 : 200 },
          },
        ]),
    );

    const result = await service.billingHistory(U);

    expect(result.map((row) => row.id)).toEqual([
      'completed-payment',
      'invoice',
    ]);
    expect(result[0]).toMatchObject({
      type: 'payment',
      balance_after: '60.00',
    });
    expect(
      prisma.subscription_payments.findMany.mock.calls[0][0].where,
    ).toEqual({ tenant_id: T, status: 'completed' });
    expect(prisma.subscription_payments.groupBy.mock.calls[0][0].where).toEqual(
      { tenant_id: T, status: 'completed' },
    );
  });

  it('anchors a bounded recent page to full-ledger DB aggregates', async () => {
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'recent-invoice',
        tenant_id: T,
        invoice_number: 'RECENT',
        total_amount: 100,
        currency: 'USD',
        created_at: new Date(3000),
      },
    ]);
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'recent-payment',
        tenant_id: T,
        payment_reference: 'RECENT-PAY',
        amount: 40,
        currency: 'USD',
        created_at: new Date(4000),
      },
    ]);
    // Older rows omitted by take:250 still contribute USD 540 to the balance.
    prisma.subscription_invoices.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { total_amount: 1000 } },
    ]);
    prisma.subscription_payments.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { amount: 400 } },
    ]);

    const result = await service.billingHistory(U);

    expect(result[0]).toMatchObject({
      id: 'recent-payment',
      balance_after: '600.00',
    });
    expect(
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0],
    ).toMatchObject({
      take: 250,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
    });
  });

  it('uses one global 250-event page so no omitted newer event corrupts a shown balance', async () => {
    const invoices = Array.from({ length: 250 }, (_, index) => ({
      id: `newer-invoice-W007-${index}`,
      tenant_id: T,
      invoice_number: `NEW-${index}`,
      total_amount: 1,
      currency: 'USD',
      created_at: new Date(10_000 - index),
    }));
    prisma.subscription_invoices.findMany.mockResolvedValueOnce(invoices);
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'older-payment-that-must-not-share-page-W007',
        tenant_id: T,
        payment_reference: 'OLDER-W007',
        amount: 5,
        currency: 'USD',
        created_at: new Date(1),
      },
    ]);
    prisma.subscription_invoices.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { total_amount: 250 } },
    ]);
    prisma.subscription_payments.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { amount: 5 } },
    ]);

    const result = await service.billingHistory(U);

    expect(result.length).toBeGreaterThan(0);
    expect(result).toHaveLength(250);
    expect(result.map((entry) => entry.id)).not.toContain(
      'older-payment-that-must-not-share-page-W007',
    );
  });

  it('reads rows and aggregate anchors in one repeatable-read snapshot', async () => {
    await service.billingHistory(U);
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: 'RepeatableRead',
    });
    expect(prisma.subscription_invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ omit: { plan_instance_id: true } }),
    );
  });

  it('keeps running balances separate when subscription currencies differ', async () => {
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'kes-invoice',
        tenant_id: T,
        invoice_number: 'KES-1',
        total_amount: 1000,
        currency: 'KES',
        created_at: new Date(4000),
      },
      {
        id: 'usd-invoice',
        tenant_id: T,
        invoice_number: 'USD-1',
        total_amount: 10,
        currency: 'USD',
        created_at: new Date(3000),
      },
    ]);
    prisma.subscription_invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 1000 } },
      { currency: 'USD', _sum: { total_amount: 10 } },
    ]);
    prisma.subscription_payments.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { amount: 400 } },
      { currency: 'USD', _sum: { amount: 3 } },
    ]);

    const result = await service.billingHistory(U);

    expect(
      result.map(({ currency, balance_after }) => ({
        currency,
        balance_after,
      })),
    ).toEqual([
      { currency: 'KES', balance_after: '600.00' },
      { currency: 'USD', balance_after: '7.00' },
    ]);
  });

  it('refuses every read for a caller without a tenant (INV-TENANCY-012)', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    await expect(service.listInvoices(U)).rejects.toThrow('No tenant context');
    await expect(service.upcomingInvoices(U)).rejects.toThrow(
      'No tenant context',
    );
    await expect(service.listPayments(U)).rejects.toThrow('No tenant context');
    await expect(service.listPlanInstances(U)).rejects.toThrow(
      'No tenant context',
    );
    await expect(service.billingHistory(U)).rejects.toThrow(
      'No tenant context',
    );
  });

  it('invoiceDto falls back to amount and default status when total/status null', async () => {
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i2',
        tenant_id: T,
        amount: 75,
        total_amount: null,
        status: null,
        due_date: null,
        paid_at: null,
        created_at: null,
      },
    ]);
    const res = await service.listInvoices(U);
    expect(res[0]).toMatchObject({ amount: '75.00', status: 'pending' });
    expect(res[0].paid_date).toBeUndefined();
  });

  it('listInvoices clamps the limit into the 1..100 range', async () => {
    await service.listInvoices(U, 0);
    expect(
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0].take,
    ).toBe(1);
    await service.listInvoices(U, 9999);
    expect(
      prisma.subscription_invoices.findMany.mock.calls.at(-1)[0].take,
    ).toBe(100);
  });

  it('listPayments defaults nullish amount/status/reference', async () => {
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'p2',
        invoice_id: 'i2',
        tenant_id: T,
        amount: null,
        currency: null,
        payment_method: 'cash',
        payment_reference: null,
        status: null,
        created_at: null,
      },
    ]);
    const res = await service.listPayments(U);
    // INV-MONEY-001 + FR-009: the unit is always present on the row; a legacy
    // NULL is reported as unknown (null), never the USD schema default.
    expect(res[0]).toMatchObject({
      amount: '0.00',
      currency: null,
      status: 'pending',
    });
    expect(res[0].transaction_id).toBeUndefined();
    // no status filter applied when status omitted
    expect(
      prisma.subscription_payments.findMany.mock.calls.at(-1)[0].where,
    ).toEqual({ tenant_id: T });
  });

  it.each(['not-money', {}, []])(
    'fails closed for malformed stored subscription money %p',
    async (amount) => {
      prisma.subscription_payments.findMany.mockResolvedValueOnce([
        {
          id: 'poisoned-payment',
          invoice_id: 'invoice',
          tenant_id: T,
          amount,
          currency: 'USD',
          payment_method: 'card',
          status: 'completed',
        },
      ]);
      await expect(service.listPayments(U)).rejects.toThrow(/malformed money/i);
    },
  );

  it('listPlanInstances blanks plan_name when the definition is missing', async () => {
    prisma.plan_instances.findMany.mockResolvedValueOnce([
      {
        id: 'pi2',
        tenant_id: T,
        plan_definition_id: 'pd-missing',
        status: null,
        started_at: null,
        expires_at: null,
      },
    ]);
    prisma.plan_definitions.findMany.mockResolvedValueOnce([]);
    const res = await service.listPlanInstances(U);
    expect(res[0]).toMatchObject({
      plan_id: 'pd-missing',
      plan_name: '',
      status: 'active',
    });
    expect(res[0].end_date).toBeUndefined();
  });

  it('listPlanInstances handles a null plan_definition_id (no defs query)', async () => {
    prisma.plan_instances.findMany.mockResolvedValueOnce([
      {
        id: 'pi3',
        tenant_id: T,
        plan_definition_id: null,
        status: 'expired',
        started_at: null,
        expires_at: new Date(0),
      },
    ]);
    const res = await service.listPlanInstances(U);
    expect(prisma.plan_definitions.findMany).not.toHaveBeenCalled();
    expect(res[0]).toMatchObject({ plan_id: '', plan_name: '' });
    expect(res[0].end_date).toBeInstanceOf(Date);
  });

  it('billingHistory tolerates missing payment_reference and null timestamps', async () => {
    prisma.subscription_invoices.findMany.mockResolvedValueOnce([
      {
        id: 'i9',
        tenant_id: T,
        invoice_number: 'INV9',
        total_amount: null,
        created_at: null,
      },
    ]);
    prisma.subscription_payments.findMany.mockResolvedValueOnce([
      {
        id: 'p9',
        tenant_id: T,
        payment_reference: null,
        amount: null,
        created_at: null,
      },
    ]);
    const res = await service.billingHistory(U);
    expect(res).toHaveLength(2);
    expect(res.map((r) => r.type).sort()).toEqual(['invoice', 'payment']);
  });
});
