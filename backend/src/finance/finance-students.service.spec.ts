import { Test, TestingModule } from '@nestjs/testing';
import { FinanceStudentsService } from './finance-students.service';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { encodeCreatedAtCursor } from '../common/keyset-pagination.helper';

const U = 'user-1';
const T = 'tenant-1';
const statementScope = { tenantWide: false, organizationIds: ['sc-1'] };

describe('FinanceStudentsService', () => {
  let service: FinanceStudentsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    organizations: { findFirst: jest.Mock; findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
    students: { findMany: jest.Mock; count: jest.Mock };
    invoices: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      aggregate: jest.Mock;
      groupBy: jest.Mock;
    };
    payments: { findMany: jest.Mock; count: jest.Mock; aggregate: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: T,
          organization_id: 'sc-1',
          school_id: 'sc-1',
        }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'sc-1' }),
        findMany: jest.fn().mockResolvedValue([{ id: 'sc-1' }]),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'bursar', organization_id: 'sc-1' }]),
      },
      students: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
      invoices: {
        findFirst: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { total_amount: 0, amount_paid: 0 } }),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      payments: {
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: 0 } }),
      },
      // No poisoned relations and no ledger allocations in these fixtures.
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(),
    };
    prisma.$transaction.mockImplementation(
      (operation: (tx: unknown) => unknown) => operation(prisma),
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceStudentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceStudentsService);
  });

  afterEach(() => jest.clearAllMocks());

  const stu = (over = {}) => ({
    id: 's-1',
    organization_id: 'sc-1',
    admission_number: 'A1',
    first_name: 'Ada',
    last_name: 'Lovelace',
    created_at: new Date('2026-01-01T00:00:00.000Z'),
    profiles: {
      id: 'p-1',
      full_name: 'Ada L',
      email: 'a@x.com',
      school_id: 'sc-1',
    },
    ...over,
  });

  // FR-009: statement rows carry their recorded unit.
  const statementPayment = (over = {}) => ({
    id: 'pay-1',
    tenant_id: T,
    student_id: 's-1',
    currency: 'KES',
    invoice_id: null,
    invoices: null,
    ...over,
  });

  it('listBasic maps to StudentBasicInfo', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    const res = await service.listBasic(U);
    expect(res).toEqual([
      { id: 's-1', admission_number: 'A1', profiles: { full_name: 'Ada L' } },
    ]);
  });

  it('listBasic falls back to first+last name when no profile', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu({ profiles: null })]);
    const res = await service.listBasic(U);
    expect(res[0].profiles.full_name).toBe('Ada Lovelace');
  });

  it('listForStatements includes email + school_id', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    const res = await service.listForStatements(T, statementScope, {
      limit: 100,
    });
    expect(res.data[0].profiles).toEqual({
      full_name: 'Ada L',
      email: 'a@x.com',
      school_id: 'sc-1',
    });
  });

  it('listForStatements returns an authoritative first-page cursor past the old cap', async () => {
    const rows = Array.from({ length: 101 }, (_, index) =>
      stu({ id: `s-${index + 1}` }),
    );
    prisma.students.findMany.mockResolvedValueOnce(rows);
    prisma.students.count.mockResolvedValueOnce(2050);

    const res = await service.listForStatements(T, statementScope, {
      limit: 100,
    });

    expect(res.data).toHaveLength(100);
    expect(res.data[0].id).toBe('s-1');
    expect(res.data.at(-1)?.id).toBe('s-100');
    expect(res.meta).toMatchObject({ total: 2050, limit: 100, hasMore: true });
    expect(res.meta.nextCursor).toEqual(expect.any(String));
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 101,
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      }),
    );
  });

  it('listForStatements honours an explicit limit and cursor on an empty page', async () => {
    prisma.students.count.mockResolvedValueOnce(40);
    const after = encodeCreatedAtCursor({
      id: 's-37',
      created_at: new Date('2026-01-02T00:00:00.000Z'),
    });
    const page = await service.listForStatements(T, statementScope, {
      limit: 37,
      after,
    });
    expect(page.data).toEqual([]);
    expect(page.meta).toEqual({
      total: 40,
      limit: 37,
      hasMore: false,
      nextCursor: null,
    });
    expect(prisma.students.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 38,
        where: expect.objectContaining({
          tenant_id: T,
          deleted_at: null,
          organization_id: { in: ['sc-1'] },
          AND: [
            { tenant_id: T },
            { organizations: { is: { tenant_id: T } } },
            {
              OR: [
                { profile_id: null },
                { profiles: { is: { tenant_id: T } } },
              ],
            },
            { organization_id: { in: ['sc-1'] } },
          ],
        }),
        cursor: { id: 's-37' },
        skip: 1,
      }),
    );
  });

  it('listForStatements preserves a single-page result', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    prisma.students.count.mockResolvedValueOnce(1);
    await expect(
      service.listForStatements(T, statementScope, { limit: 100 }),
    ).resolves.toEqual({
      data: [
        {
          id: 's-1',
          admission_number: 'A1',
          profiles: {
            full_name: 'Ada L',
            email: 'a@x.com',
            school_id: 'sc-1',
          },
        },
      ],
      meta: { total: 1, limit: 100, hasMore: false, nextCursor: null },
      pagination: 'LIVE_KEYSET',
    });
  });

  it('search builds an OR over name/admission + clamps limit', async () => {
    prisma.students.findMany.mockResolvedValueOnce([stu()]);
    await service.search(U, 'ada', 999);
    const args = prisma.students.findMany.mock.calls.at(-1)[0];
    expect(args.where.OR).toHaveLength(3);
    expect(args.take).toBe(50);
  });

  it('search short-circuits an empty query', async () => {
    expect(await service.search(U, '   ', 10)).toEqual([]);
    expect(prisma.students.findMany).not.toHaveBeenCalled();
  });

  it('getInvoiceTenant returns the scoped tenant or null', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({ tenant_id: T });
    expect(await service.getInvoiceTenant(U, 'inv-1')).toEqual({
      tenant_id: T,
    });
    expect(prisma.invoices.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ deleted_at: null }),
      }),
    );
    prisma.invoices.findFirst.mockResolvedValueOnce(null);
    expect(await service.getInvoiceTenant(U, 'inv-x')).toEqual({
      tenant_id: null,
    });
  });

  it('getInvoiceStudentProfile scopes by tenant', async () => {
    prisma.invoices.findFirst.mockResolvedValueOnce({
      id: 'inv-1',
      students: {},
    });
    await service.getInvoiceStudentProfile(U, 'inv-1');
    expect(prisma.invoices.findFirst.mock.calls.at(-1)[0].where).toMatchObject({
      id: 'inv-1',
      tenant_id: T,
    });
  });

  it('getStatement sums invoiced/paid/outstanding per currency from the owing-status groups', async () => {
    // Rows and totals are both unbounded within the same repeatable-read snapshot.
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 10000, currency: 'KES' },
      { total_amount: 5000, currency: 'KES' },
    ]);
    // Totals come only from the per-currency owing-status groups (FR-033).
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 15000, amount_paid: 4000 } },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      statementPayment({ amount: 4000, status: 'completed' }),
      statementPayment({ id: 'pay-2', amount: 9999, status: 'pending' }),
    ]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary).toEqual({
      byCurrency: [
        {
          currency: 'KES',
          totalInvoiced: '15000.00',
          totalPaid: '4000.00',
          totalOutstanding: '11000.00',
        },
      ],
      currencies: ['KES'],
      totalInvoiced: '15000.00',
      totalPaid: '4000.00',
      totalOutstanding: '11000.00',
    });
  });

  it('scopes every statement ledger read to the authorizing school rows', async () => {
    const actorScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    await service.getStatement(U, 's-1', actorScope);

    for (const call of [
      prisma.invoices.findMany.mock.calls.at(-1),
      prisma.payments.findMany.mock.calls.at(-1),
      prisma.invoices.groupBy.mock.calls.at(-1),
    ]) {
      expect(call?.[0].where).toEqual(
        expect.objectContaining({
          tenant_id: T,
          student_id: 's-1',
          AND: expect.any(Array),
        }),
      );
    }
  });

  // invoices.currency is VARCHAR(3) DEFAULT 'KES' PER ROW and the ledger
  // aggregate has no currency predicate, so the bare totals add KES to USD.
  // Every consumer stamped its own default denomination on that sum; the
  // distinct set is what lets them say "Mixed currencies" instead.
  it('getStatement reports the distinct currencies behind the summed totals', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'USD', _sum: { total_amount: 10000, amount_paid: 0 } },
      { currency: 'KES', _sum: { total_amount: 300000, amount_paid: 1000 } },
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(prisma.invoices.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({ by: ['currency'] }),
    );
    expect(res.data.summary.currencies).toEqual(['KES', 'USD']);
    expect(res.data.summary.byCurrency).toEqual([
      {
        currency: 'KES',
        totalInvoiced: '300000.00',
        totalPaid: '1000.00',
        totalOutstanding: '299000.00',
      },
      {
        currency: 'USD',
        totalInvoiced: '10000.00',
        totalPaid: '0.00',
        totalOutstanding: '10000.00',
      },
    ]);
    // FR-033: KES 300,000 + USD 10,000 is never summed into a scalar.
    expect(res.data.summary).toMatchObject({
      totalInvoiced: null,
      totalPaid: null,
      totalOutstanding: null,
    });
    expect(res.meta.currencies).toEqual(['KES', 'USD']);
  });

  // FR-009: a stored NULL is an unrecorded unit, not a legacy KES row. It is
  // refused (422) rather than folded into KES, which would misstate a mixed
  // ledger as single-currency.
  it('getStatement refuses a null-currency aggregate instead of folding it into KES', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: null, _sum: { total_amount: 200, amount_paid: 0 } },
      { currency: 'kes', _sum: { total_amount: 300, amount_paid: 50 } },
    ]);

    await expect(service.getStatement(U, 's-1')).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });
  });

  it('getStatement canonicalizes a recorded lower-case unit', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'kes', _sum: { total_amount: 300, amount_paid: 50 } },
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(res.data.summary.currencies).toEqual(['KES']);
    expect(res.data.summary.byCurrency).toEqual([
      {
        currency: 'KES',
        totalInvoiced: '300.00',
        totalPaid: '50.00',
        totalOutstanding: '250.00',
      },
    ]);
  });

  it('getStatement totalInvoiced follows the owing-status ledger aggregate (R62)', async () => {
    // The aggregate remains authoritative for owing statuses and cannot be
    // replaced with a capped display-array sum.
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 6000, currency: 'KES' },
      { total_amount: 3000, currency: 'KES' },
    ]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 250000, amount_paid: 100000 } },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    // totalInvoiced excludes voided/draft invoices so a written-off
    // one can't inflate the student's outstanding balance.
    expect(prisma.invoices.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          student_id: 's-1',
          deleted_at: null,
          status: { notIn: ['cancelled', 'refunded', 'draft'] },
        }),
        _sum: { total_amount: true, amount_paid: true },
      }),
    );
    expect(prisma.payments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          student_id: 's-1',
          deleted_at: null,
        }),
      }),
    );
    expect(res.data.summary).toEqual({
      byCurrency: [
        {
          currency: 'KES',
          totalInvoiced: '250000.00',
          totalPaid: '100000.00',
          totalOutstanding: '150000.00',
        },
      ],
      currencies: ['KES'],
      totalInvoiced: '250000.00',
      totalPaid: '100000.00',
      totalOutstanding: '150000.00',
    });
  });

  it('getStatement follows the invoice ledger, so a refund re-opens the balance (R18)', async () => {
    // A payment of 10000 was refunded via the manual workflow: it decremented
    // invoice.amount_paid to 6000 but left the payment row status 'completed'.
    // The OLD code summed 'completed' payments (10000) and reported 0 owed; the
    // ledger groups (amount_paid 6000) correctly report 4000 still owed.
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 10000, currency: 'KES' },
    ]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 10000, amount_paid: 6000 } },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      statementPayment({ amount: 10000, status: 'completed' }), // still 'completed' post-refund
    ]);
    const res = await service.getStatement(U, 's-1');
    // totalPaid must NOT sum the payment rows (that would show 0 owed).
    expect(prisma.payments.aggregate).not.toHaveBeenCalled();
    expect(res.data.summary).toMatchObject({
      totalInvoiced: '10000.00',
      totalPaid: '6000.00',
      totalOutstanding: '4000.00',
    });
  });

  it('getStatement treats null aggregates as zero invoiced/paid', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      { total_amount: 8000, currency: 'KES' },
    ]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 8000, amount_paid: null } },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary.totalPaid).toBe('0.00');
    expect(res.data.summary.totalOutstanding).toBe('8000.00');
  });

  it('getStatement treats a null invoiced aggregate as zero invoiced', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: null, amount_paid: 0 } },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    const res = await service.getStatement(U, 's-1');
    expect(res.data.summary.totalInvoiced).toBe('0.00');
    expect(res.data.summary.totalOutstanding).toBe('0.00');
  });

  it('serializes exact decimal strings without IEEE subtraction artifacts', async () => {
    prisma.invoices.groupBy.mockResolvedValueOnce([
      {
        currency: 'USD',
        _sum: { total_amount: '0.30', amount_paid: '0.20' },
      },
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(res.data.summary).toEqual({
      currencies: ['USD'],
      byCurrency: [
        {
          currency: 'USD',
          totalInvoiced: '0.30',
          totalPaid: '0.20',
          totalOutstanding: '0.10',
        },
      ],
      totalInvoiced: '0.30',
      totalPaid: '0.20',
      totalOutstanding: '0.10',
    });
  });

  it('serializes every projected statement row money field as fixed-2', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      {
        id: 'inv-1',
        currency: 'KES',
        total_amount: new Prisma.Decimal('10'),
        amount_paid: new Prisma.Decimal('0.3'),
      },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      statementPayment({ amount: new Prisma.Decimal('0.2') }),
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(res.data.invoices[0]).toMatchObject({
      total_amount: '10.00',
      amount_paid: '0.30',
    });
    expect(res.data.payments[0]).toMatchObject({ amount: '0.20' });
    expect(prisma.invoices.findMany.mock.calls[0][0].select).toMatchObject({
      invoice_number: true,
      total_amount: true,
      amount_paid: true,
      terms: { select: { id: true, name: true } },
    });
    expect(prisma.payments.findMany.mock.calls[0][0].select).toMatchObject({
      payment_reference: true,
      payment_method: true,
      invoices: {
        select: { id: true, invoice_number: true, student_id: true },
      },
    });
  });

  it('FR-009: refuses a legacy statement invoice row with no recorded unit', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      { id: 'invoice-legacy', currency: null },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 0, amount_paid: 0 } },
    ]);

    await expect(service.getStatement(U, 's-1')).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });
  });

  it('emits canonical units for statement rows; a unit-less payment takes its linked invoice unit', async () => {
    prisma.invoices.findMany.mockResolvedValueOnce([
      { id: 'invoice-legacy', currency: 'kes' },
    ]);
    prisma.payments.findMany.mockResolvedValueOnce([
      statementPayment({
        id: 'payment-legacy',
        currency: null,
        invoice_id: 'invoice-legacy',
        invoices: {
          id: 'invoice-legacy',
          invoice_number: 'INV-LEGACY',
          student_id: 's-1',
          currency: 'ugx',
        },
      }),
    ]);
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 0, amount_paid: 0 } },
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(res.data.invoices[0]?.currency).toBe('KES');
    expect(res.data.payments[0]?.currency).toBe('UGX');
    expect(prisma.payments.findMany.mock.calls[0][0].select.invoices).toEqual({
      select: {
        id: true,
        invoice_number: true,
        student_id: true,
        currency: true,
      },
    });
  });

  it('fails closed on a same-tenant payment linked to another student invoice', async () => {
    prisma.payments.findMany.mockResolvedValueOnce([
      statementPayment({
        invoice_id: 'invoice-student-b',
        invoices: {
          id: 'invoice-student-b',
          invoice_number: 'INV-B',
          student_id: 'student-b',
        },
      }),
    ]);

    await expect(service.getStatement(U, 's-1')).rejects.toThrow(
      'Payment invoice relation ownership could not be established',
    );
  });

  it.each([
    ['missing invoice/student relation', 'poisoned_invoice_relation'],
    ['cross-tenant payment relation', 'poisoned_payment_relation'],
  ] as const)(
    'fails the complete statement before materialization for a %s',
    async (_label, poisonedKey) => {
      prisma.$queryRaw.mockResolvedValueOnce([
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
          [poisonedKey]: true,
        },
      ]);

      await expect(service.getStatement(U, 's-1')).rejects.toThrow(
        'Student statement relation ownership could not be established',
      );
      expect(prisma.invoices.findMany).not.toHaveBeenCalled();
      expect(prisma.payments.findMany).not.toHaveBeenCalled();
      expect(prisma.invoices.aggregate).not.toHaveBeenCalled();
      expect(prisma.invoices.groupBy).not.toHaveBeenCalled();
    },
  );

  it('fails closed when a currency is overpaid beside a valid currency', async () => {
    prisma.invoices.groupBy.mockResolvedValueOnce([
      {
        currency: 'KES',
        _sum: { total_amount: '100.00', amount_paid: '90.00' },
      },
      {
        currency: 'USD',
        _sum: { total_amount: '10.00', amount_paid: '10.01' },
      },
    ]);

    await expect(service.getStatement(U, 's-1')).rejects.toThrow(
      'Statement USD aggregate paid amount exceeds invoiced amount',
    );
  });

  it('fails closed when a currency aggregate is overpaid', async () => {
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: '100.00', amount_paid: '90.00' },
    });
    prisma.invoices.groupBy.mockResolvedValueOnce([
      {
        currency: 'KES',
        _sum: { total_amount: '10.00', amount_paid: '10.01' },
      },
    ]);

    await expect(service.getStatement(U, 's-1')).rejects.toThrow(
      'Statement KES aggregate paid amount exceeds invoiced amount',
    );
  });

  it('getStatement returns a truthful complete report from server-sized batches in one repeatable-read snapshot', async () => {
    const invoiceRows = Array.from({ length: 501 }, (_, index) => ({
      id: `invoice-${String(index + 1).padStart(3, '0')}`,
      tag: `tagged-invoice-${index + 1}`,
      currency: 'KES',
      total_amount: index === 500 ? 1000 : 1,
      amount_paid: index === 500 ? 350 : 0,
    }));
    const paymentRows = [
      statementPayment({ id: 'payment-001', tag: 'tagged-payment-a' }),
      statementPayment({ id: 'payment-002', tag: 'tagged-payment-b' }),
    ];
    const pageFrom = <T extends { id: string }>(rows: T[], args: any) => {
      const start = args.cursor
        ? rows.findIndex((row) => row.id === args.cursor.id) + args.skip
        : 0;
      return rows.slice(start, start + args.take);
    };
    prisma.invoices.findMany.mockImplementation((args) =>
      Promise.resolve(pageFrom(invoiceRows, args)),
    );
    prisma.payments.findMany.mockImplementation((args) =>
      Promise.resolve(pageFrom(paymentRows, args)),
    );
    prisma.invoices.groupBy.mockResolvedValueOnce([
      { currency: 'KES', _sum: { total_amount: 1500, amount_paid: 350 } },
    ]);

    const res = await service.getStatement(U, 's-1');

    expect(res.data.invoices).toHaveLength(501);
    expect(res.data.invoices.map((row) => row.tag)).toEqual(
      invoiceRows.map((row) => row.tag),
    );
    expect(new Set(res.data.invoices.map((row) => row.id)).size).toBe(501);
    expect(res.data.payments).toHaveLength(2);
    expect(res.data.payments.map((row) => row.tag)).toEqual([
      'tagged-payment-a',
      'tagged-payment-b',
    ]);
    expect(res.data.summary).toEqual({
      byCurrency: [
        {
          currency: 'KES',
          totalInvoiced: '1500.00',
          totalPaid: '350.00',
          totalOutstanding: '1150.00',
        },
      ],
      currencies: ['KES'],
      totalInvoiced: '1500.00',
      totalPaid: '350.00',
      totalOutstanding: '1150.00',
    });
    expect(
      res.data.invoices.reduce((sum, row) => sum + Number(row.total_amount), 0),
    ).toBe(Number(res.data.summary.totalInvoiced));
    expect(res.meta).toEqual({
      invoiceCount: 501,
      paymentCount: 2,
      complete: true,
      generatedAt: expect.any(String),
      asOf: expect.any(String),
      cohortId: expect.stringMatching(/^[0-9a-f]{64}$/),
      sourceVersion: expect.stringMatching(/^[0-9a-f]{64}$/),
      currencies: ['KES'],
      coverage: { capped: false, estimated: false },
      authorization: { scope: 'tenant' },
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledTimes(2);
    expect(prisma.payments.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ take: 500 }),
    );
    expect(prisma.invoices.findMany).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({
        cursor: { id: 'invoice-500' },
        skip: 1,
        take: 500,
      }),
    );
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
      timeout: 30_000,
    });
  });

  it('getStatement preserves a truthful empty complete-report envelope', async () => {
    const res = await service.getStatement(U, 's-1');
    expect(res.data.invoices).toEqual([]);
    expect(res.data.payments).toEqual([]);
    expect(res.meta).toEqual({
      invoiceCount: 0,
      paymentCount: 0,
      complete: true,
      generatedAt: expect.any(String),
      asOf: expect.any(String),
      cohortId: expect.stringMatching(/^[0-9a-f]{64}$/),
      sourceVersion: expect.stringMatching(/^[0-9a-f]{64}$/),
      currencies: [],
      coverage: { capped: false, estimated: false },
      authorization: { scope: 'tenant' },
    });
    expect(prisma.invoices.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 500 }),
    );
  });

  it('every method degrades safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.listBasic(U)).toEqual([]);
    await expect(
      service.listForStatements('', statementScope, { limit: 100 }),
    ).rejects.toThrow();
    expect(await service.search(U, 'x')).toEqual([]);
    expect(await service.getInvoiceTenant(U, 'i')).toEqual({ tenant_id: null });
    expect(await service.getInvoiceStudentProfile(U, 'i')).toBeNull();
    expect(
      (await service.getStatement(U, 's')).data.summary.totalInvoiced,
    ).toBeNull();
  });

  // BP-STATEMENT-VIEW-001 (feature-31 FR-033/FR-034, BP-STATEMENT-VIEW-AC-001,
  // BP-BLUEPRINT-0249-R01-AC-001, BP-BLUEPRINT-0274-R03-AC-001).
  describe('statement disclosure and completeness (BP-STATEMENT-VIEW-001)', () => {
    const invoiceRow = (over = {}) => ({
      id: 'inv-1',
      status: 'pending',
      currency: 'KES',
      total_amount: 1000,
      amount_paid: 0,
      ...over,
    });

    it('discloses cohort coverage, authorization scope and a content-addressed source version', async () => {
      prisma.invoices.findMany.mockResolvedValueOnce([
        invoiceRow(),
        invoiceRow({ id: 'inv-2', currency: 'USD', total_amount: 50 }),
      ]);
      prisma.invoices.groupBy.mockResolvedValueOnce([
        { currency: 'KES', _sum: { total_amount: 1000, amount_paid: 0 } },
        { currency: 'USD', _sum: { total_amount: 50, amount_paid: 0 } },
      ]);
      prisma.payments.findMany.mockResolvedValueOnce([
        statementPayment({ amount: 100, currency: 'KES', status: 'completed' }),
      ]);

      const tenantWide = await service.getStatement(U, 's-1');
      expect(tenantWide.meta).toMatchObject({
        invoiceCount: 2,
        paymentCount: 1,
        complete: true,
        currencies: ['KES', 'USD'],
        coverage: { capped: false, estimated: false },
        authorization: { scope: 'tenant' },
      });
      expect(tenantWide.meta.sourceVersion).toMatch(/^[0-9a-f]{64}$/);
      expect(new Date(tenantWide.meta.generatedAt).toISOString()).toBe(
        tenantWide.meta.generatedAt,
      );
      // Row currency stays on each row; the disclosure never converts it.
      expect(tenantWide.data.invoices).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ id: 'inv-1', currency: 'KES' }),
          expect.objectContaining({ id: 'inv-2', currency: 'USD' }),
        ]),
      );

      prisma.invoices.findMany.mockResolvedValueOnce([invoiceRow()]);
      prisma.payments.findMany.mockResolvedValueOnce([]);
      const schoolScoped = await service.getStatement(U, 's-1', {
        tenantWide: false,
        organizationIds: ['school-a'],
      });
      expect(schoolScoped.meta.authorization).toEqual({ scope: 'school' });
    });

    it('keeps the source version stable for the same cohort and changes it when a row changes', async () => {
      const rows = [invoiceRow(), invoiceRow({ id: 'inv-2' })];
      const payment = statementPayment({ amount: 100, status: 'completed' });
      prisma.invoices.findMany.mockResolvedValue(rows);
      prisma.payments.findMany.mockResolvedValue([payment]);

      const first = await service.getStatement(U, 's-1');
      const again = await service.getStatement(U, 's-1');
      expect(again.meta.sourceVersion).toBe(first.meta.sourceVersion);

      prisma.payments.findMany.mockResolvedValue([
        statementPayment({ amount: 100, status: 'pending' }),
      ]);
      const changed = await service.getStatement(U, 's-1');
      expect(changed.meta.sourceVersion).not.toBe(first.meta.sourceVersion);
      prisma.invoices.findMany.mockResolvedValue([]);
      prisma.payments.findMany.mockResolvedValue([]);
    });

    it('changes the source version when any displayed field changes, not only the amounts', async () => {
      const baseInvoice = () =>
        invoiceRow({
          invoice_number: 'INV-1',
          due_date: new Date('2026-01-10T00:00:00.000Z'),
          terms: { id: 'term-1', name: 'Term 1' },
        });
      const basePayment = () =>
        statementPayment({
          amount: 100,
          currency: 'KES',
          status: 'completed',
          payment_method: 'mpesa',
          payment_reference: 'REF-1',
          payment_date: new Date('2026-01-05T00:00:00.000Z'),
        });
      const readVersion = async (
        invoice: Record<string, unknown>,
        payment: Record<string, unknown>,
      ) => {
        prisma.invoices.findMany.mockResolvedValueOnce([invoice]);
        prisma.payments.findMany.mockResolvedValueOnce([payment]);
        return (await service.getStatement(U, 's-1')).meta.sourceVersion;
      };

      const first = await readVersion(baseInvoice(), basePayment());
      // Identical input must reproduce the identical digest.
      expect(await readVersion(baseInvoice(), basePayment())).toBe(first);

      expect(
        await readVersion(
          { ...baseInvoice(), due_date: new Date('2026-02-10T00:00:00.000Z') },
          basePayment(),
        ),
      ).not.toBe(first);
      expect(
        await readVersion(baseInvoice(), {
          ...basePayment(),
          payment_reference: 'REF-2',
        }),
      ).not.toBe(first);
      expect(
        await readVersion(
          { ...baseInvoice(), terms: { id: 'term-1', name: 'Term 2' } },
          basePayment(),
        ),
      ).not.toBe(first);
      expect(
        await readVersion(baseInvoice(), {
          ...basePayment(),
          payment_method: 'bank_transfer',
        }),
      ).not.toBe(first);
      expect(
        await readVersion(
          { ...baseInvoice(), invoice_number: 'INV-2' },
          basePayment(),
        ),
      ).not.toBe(first);
    });

    it('keeps every obligation past the internal page boundary in the rows and the count', async () => {
      const page = (start: number, size: number) =>
        Array.from({ length: size }, (_, i) =>
          invoiceRow({ id: `inv-${String(start + i).padStart(4, '0')}` }),
        );
      // STATEMENT_INTERNAL_BATCH_SIZE is 500: a full first page must trigger a
      // second read, and the last obligation must not be dropped by paging.
      prisma.invoices.findMany
        .mockResolvedValueOnce(page(0, 500))
        .mockResolvedValueOnce(page(500, 1));
      prisma.payments.findMany.mockResolvedValueOnce([]);

      const res = await service.getStatement(U, 's-1');
      expect(res.meta.invoiceCount).toBe(501);
      expect(res.data.invoices).toHaveLength(501);
      expect(res.data.invoices.at(-1)).toMatchObject({ id: 'inv-0500' });
      expect(prisma.invoices.findMany).toHaveBeenCalledTimes(2);
    });

    it('keeps rows and per-currency totals identical across internal page sizes 1, 7 and 100 (FR-034)', async () => {
      const rows = Array.from({ length: 23 }, (_, i) =>
        invoiceRow({
          id: `inv-${String(i + 1).padStart(4, '0')}`,
          currency: i % 3 === 0 ? 'USD' : 'KES',
          total_amount: 100 + i,
          amount_paid: i % 2,
        }),
      );
      const pageFrom = (args: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const start = args.cursor
          ? rows.findIndex((row) => row.id === args.cursor?.id) +
            (args.skip ?? 0)
          : 0;
        return rows.slice(start, start + args.take);
      };
      // Totals are read from the owing-status groups, which must agree with
      // the complete row cohort whatever the internal page size.
      const groups = ['KES', 'USD'].map((currency) => {
        const own = rows.filter((row) => row.currency === currency);
        return {
          currency,
          _sum: {
            total_amount: own.reduce((sum, row) => sum + row.total_amount, 0),
            amount_paid: own.reduce((sum, row) => sum + row.amount_paid, 0),
          },
        };
      });
      prisma.invoices.groupBy.mockResolvedValue(groups);
      prisma.invoices.findMany.mockImplementation((args) =>
        Promise.resolve(pageFrom(args)),
      );
      prisma.payments.findMany.mockResolvedValue([]);

      const results: Awaited<ReturnType<typeof service.getStatement>>[] = [];
      for (const size of [1, 7, 100]) {
        results.push(
          await service.getStatement(U, 's-1', undefined, {
            internalBatchSize: size,
          }),
        );
      }

      const expectedByCurrency = groups.map(({ currency, _sum }) => {
        const invoiced = _sum.total_amount;
        const paid = _sum.amount_paid;
        return {
          currency,
          totalInvoiced: invoiced.toFixed(2),
          totalPaid: paid.toFixed(2),
          totalOutstanding: (invoiced - paid).toFixed(2),
        };
      });
      expect(Array.from(results).length).toBeGreaterThan(0);
      for (const res of results) {
        expect(res.data.invoices.map((row) => row.id)).toEqual(
          rows.map((row) => row.id),
        );
        expect(res.meta.invoiceCount).toBe(23);
        expect(res.data.summary.byCurrency).toEqual(expectedByCurrency);
        expect(res.data.summary).toMatchObject({
          totalInvoiced: null,
          totalPaid: null,
          totalOutstanding: null,
        });
        expect(res.meta.sourceVersion).toBe(results[0].meta.sourceVersion);
      }
    });

    it('reads only the caller tenant: a second tenant gets no reads against the first tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-2' });

      await service.getStatement(U, 's-1');

      for (const call of [
        prisma.invoices.findMany.mock.calls.at(-1),
        prisma.payments.findMany.mock.calls.at(-1),
        prisma.invoices.groupBy.mock.calls.at(-1),
      ]) {
        expect(call?.[0].where).toEqual(
          expect.objectContaining({
            tenant_id: 'tenant-2',
            student_id: 's-1',
          }),
        );
        expect(call?.[0].where.tenant_id).not.toBe(T);
      }
    });

    it('applies the sibling-school predicate to every statement read and never to tenant-wide actors', async () => {
      await service.getStatement(U, 's-1', {
        tenantWide: false,
        organizationIds: ['school-b'],
      });
      const schoolReads = [
        prisma.invoices.findMany.mock.calls.at(-1)?.[0].where,
        prisma.payments.findMany.mock.calls.at(-1)?.[0].where,
        prisma.invoices.groupBy.mock.calls.at(-1)?.[0].where,
      ];
      for (const where of schoolReads) {
        expect(JSON.stringify(where)).toContain('school-b');
      }

      await service.getStatement(U, 's-1', {
        tenantWide: true,
        organizationIds: [],
      });
      expect(
        JSON.stringify(prisma.invoices.findMany.mock.calls.at(-1)?.[0].where),
      ).not.toContain('school-b');
    });
  });
});
