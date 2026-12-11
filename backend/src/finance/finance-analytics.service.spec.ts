import { Test, TestingModule } from '@nestjs/testing';
import { FinanceAnalyticsService } from './finance-analytics.service';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';

const U = 'user-1';
const T = 'tenant-1';

function queryRawWithCleanRelationPreflights(): jest.Mock {
  const queuedRows: unknown[] = [];
  const queryRaw = jest.fn(async (query: { strings?: readonly string[] }) => {
    const sql = query.strings?.join('?') ?? '';
    if (sql.includes('AS paid_delta')) return [];
    if (sql.includes('poisoned_invoice_relation')) {
      return [
        {
          poisoned_invoice_relation: false,
          poisoned_payment_relation: false,
        },
      ];
    }
    const expectedKey = sql.includes(' AS days')
      ? 'days'
      : sql.includes('GROUP BY p.payment_method')
        ? 'method'
        : undefined;
    if (expectedKey) {
      const matching = queuedRows.findIndex(
        (rows) =>
          Array.isArray(rows) &&
          rows.length > 0 &&
          typeof rows[0] === 'object' &&
          rows[0] !== null &&
          expectedKey in rows[0],
      );
      if (matching >= 0) return queuedRows.splice(matching, 1)[0];
    }
    return queuedRows.shift() ?? [];
  });
  queryRaw.mockResolvedValueOnce = ((rows: unknown) => {
    queuedRows.push(rows);
    return queryRaw;
  }) as typeof queryRaw.mockResolvedValueOnce;
  return queryRaw;
}

describe('FinanceAnalyticsService', () => {
  let service: FinanceAnalyticsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    tenants: { findUnique: jest.Mock };
    invoices: { aggregate: jest.Mock };
    payments: { aggregate: jest.Mock; groupBy: jest.Mock };
    $queryRaw: jest.Mock;
  };

  const dataRawCalls = () =>
    prisma.$queryRaw.mock.calls.filter(([query]) => {
      const sql = (query as { strings?: readonly string[] }).strings?.join('?');
      return !sql?.includes('poisoned_invoice_relation');
    });

  /** KES is the schema default, so legacy NULL rows belong to it. */
  // FR-009: exactly the tenant unit; a NULL-currency row is never folded in.
  const KES_WHERE = {
    currency: { equals: 'KES', mode: 'insensitive' },
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      invoices: { aggregate: jest.fn() },
      payments: { aggregate: jest.fn(), groupBy: jest.fn() },
      $queryRaw: queryRawWithCleanRelationPreflights(),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceAnalyticsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(FinanceAnalyticsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('monthlyRevenue maps + chronologically re-orders settlement-month rows', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { month: '2026-05', revenue: '2713.27', invoice_count: 4, paid_count: 6 },
      { month: '2026-04', revenue: '1109.41', invoice_count: 2, paid_count: 3 },
    ]);
    const res = await service.monthlyRevenue(U);
    expect(res[0]).toEqual({
      month: '2026-04',
      currency: 'KES',
      revenue: '1109.41',
      invoice_count: 2,
      paid_count: 3,
    });
    expect(res[1]).toEqual({
      month: '2026-05',
      currency: 'KES',
      revenue: '2713.27',
      invoice_count: 4,
      paid_count: 6,
    });
  });

  it('preserves cents above the binary64 safe-integer boundary', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        month: '2026-05',
        revenue: '90071992547409.91',
        invoice_count: 1,
        paid_count: 1,
      },
    ]);
    expect((await service.monthlyRevenue(U))[0].revenue).toBe(
      '90071992547409.91',
    );
  });

  it('monthlyRevenue buckets cash by payment_date, never invoice issue_date', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await service.monthlyRevenue(U);
    const sql = dataRawCalls()[0][0].strings.join('?');

    expect(sql).toContain("date_trunc('month', p.payment_date)");
    expect(sql).not.toContain('issue_date');
  });

  it('monthlyRevenue preserves completed-only net collection accounting', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await service.monthlyRevenue(U);
    const sql = dataRawCalls()[0][0].strings.join('?');

    expect(sql).toContain("p.status = 'completed'");
    expect(sql).toContain("p.metadata->'refunded_amount'");
    expect(sql).toContain("p.metadata->'manual_refunded_amount'");
    expect(sql).toContain("p.metadata->'stripe_disputed_amount'");
  });

  it('mrr computes growth from current vs previous month', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ amount: 1500 }])
      .mockResolvedValueOnce([{ amount: 1000 }]);
    const res = await service.mrr(U);
    expect(res).toEqual({
      currency: 'KES',
      current_mrr: '1500.00',
      previous_mrr: '1000.00',
      growth_percentage: 50,
    });
  });

  it('mrr returns 0 growth when previous month was empty', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{ amount: 500 }])
      .mockResolvedValueOnce([{ amount: null }]);
    expect((await service.mrr(U)).growth_percentage).toBe(0);
  });

  // ---- R120-27 (INV-TIME-001): the MRR window is the TENANT's month ----
  describe('mrr month window (R120-27)', () => {
    /** Date-typed bind values of the Nth $queryRaw call, in ISO order. */
    const dateBinds = (call: number): string[] =>
      (dataRawCalls()[call][0].values as unknown[])
        .filter((v): v is Date => v instanceof Date)
        .map((d) => d.toISOString());

    const runMrr = async (tz: string | null, at: string) => {
      jest.useFakeTimers().setSystemTime(new Date(at));
      prisma.tenants.findUnique.mockResolvedValue({
        currency: 'KES',
        ...(tz ? { timezone: tz } : {}),
      });
      prisma.$queryRaw
        .mockResolvedValueOnce([{ amount: 10 }])
        .mockResolvedValueOnce([{ amount: 10 }]);
      await service.mrr(U);
    };

    afterEach(() => jest.useRealTimers());

    it('REGRESSION: the current-month sum is BOUNDED ABOVE', async () => {
      // The current_mrr call passed no upper bound while previous_mrr — in the
      // same expression — did. A KES 120,000 payment keyed to a mistyped year
      // ("2027-08-15", accepted by @IsDateString) was therefore added to
      // "Collected this month" every month until that date arrived, and
      // excluded from previous_mrr, skewing growth_percentage as well.
      await runMrr('Africa/Nairobi', '2026-09-21T09:15:00.000Z');

      expect(dateBinds(0)).toEqual([
        '2026-09-01T00:00:00.000Z',
        '2026-10-01T00:00:00.000Z',
      ]);
      expect(dataRawCalls()[0][0].strings.join('?')).toContain(
        'p.payment_date <',
      );
    });

    it('REGRESSION: the month is the TENANT calendar month, not the server month', async () => {
      // 21:30 UTC on 31 Aug is already 00:30 on 1 Sep in Nairobi (UTC+3), and
      // every payment write stamps payment_date with the TENANT-local calendar
      // date. Anchoring on the server instant made the tile read ~0 for the
      // three hours around each month boundary.
      await runMrr('Africa/Nairobi', '2026-08-31T21:30:00.000Z');

      expect(dateBinds(0)).toEqual([
        '2026-09-01T00:00:00.000Z',
        '2026-10-01T00:00:00.000Z',
      ]);
      expect(dateBinds(1)).toEqual([
        '2026-08-01T00:00:00.000Z',
        '2026-09-01T00:00:00.000Z',
      ]);
    });

    it('the previous-month window abuts the current one with no gap or overlap', async () => {
      await runMrr('Africa/Lagos', '2026-03-15T12:00:00.000Z');

      const cur = dateBinds(0);
      const prev = dateBinds(1);
      expect(prev[1]).toBe(cur[0]);
      expect(prev).toEqual([
        '2026-02-01T00:00:00.000Z',
        '2026-03-01T00:00:00.000Z',
      ]);
    });

    it('rolls the year over correctly in January', async () => {
      await runMrr('Africa/Nairobi', '2026-01-10T06:00:00.000Z');

      expect(dateBinds(0)).toEqual([
        '2026-01-01T00:00:00.000Z',
        '2026-02-01T00:00:00.000Z',
      ]);
      expect(dateBinds(1)).toEqual([
        '2025-12-01T00:00:00.000Z',
        '2026-01-01T00:00:00.000Z',
      ]);
    });

    it('falls back to the UTC month when the tenant has no usable zone', async () => {
      await runMrr(null, '2026-09-21T09:15:00.000Z');

      expect(dateBinds(0)).toEqual([
        '2026-09-01T00:00:00.000Z',
        '2026-10-01T00:00:00.000Z',
      ]);
    });
  });

  it('avgInvoice rounds average + median', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { average_amount: '5000.555', median_amount: '4000', total_invoices: 10 },
    ]);
    const res = await service.avgInvoice(U);
    expect(res).toEqual({
      currency: 'KES',
      average_amount: '5000.56',
      median_amount: '4000.00',
      total_invoices: 10,
    });
  });

  it('avgInvoice rounds exact decimal ties without an IEEE float detour', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { average_amount: '1.005', median_amount: '2.675', total_invoices: 2 },
    ]);
    await expect(service.avgInvoice(U)).resolves.toEqual({
      currency: 'KES',
      average_amount: '1.01',
      median_amount: '2.68',
      total_invoices: 2,
    });
  });

  it('computes median with NUMERIC window arithmetic, never percentile_cont float', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{}]);
    await service.avgInvoice(U);
    const sql = dataRawCalls()[0][0].strings.join('?');
    expect(sql).toContain('ROW_NUMBER()');
    expect(sql).toContain('AVG(total_amount) FILTER');
    expect(sql).not.toContain('PERCENTILE_CONT');
  });

  it('collectionRate divides collected by invoiced', async () => {
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 10000, amount_paid: 7500 },
    });
    expect(await service.collectionRate(U)).toEqual({
      currency: 'KES',
      collection_rate: 75,
      total_invoiced: '10000.00',
      total_collected: '7500.00',
    });
  });

  it('collectionRate excludes a cancelled invoice from the rate denominator', async () => {
    // A cancelled invoice keeps total_amount>0 / amount_paid=0. If it counted,
    // it would inflate the denominator and understate the rate. Lock the
    // aggregate to real invoices only: [...OUTSTANDING_INVOICE_STATUSES, 'paid'].
    prisma.invoices.aggregate.mockResolvedValueOnce({
      _sum: { total_amount: 8000, amount_paid: 6000 },
    });
    const res = await service.collectionRate(U);
    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          deleted_at: null,
          status: { in: [...OUTSTANDING_INVOICE_STATUSES, 'paid'] },
          ...KES_WHERE,
        }),
      }),
    );
    // 'cancelled' is not in the queried status set → excluded from invoiced.
    expect([...OUTSTANDING_INVOICE_STATUSES, 'paid']).not.toContain(
      'cancelled',
    );
    // Denominator = 8000 (real invoices only), so 6000/8000 = 75%.
    expect(res.collection_rate).toBe(75);
  });

  it('paymentMethods computes per-method percentage', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { method: 'cash', count: 3, amount: 3000 },
      { method: 'mpesa', count: 1, amount: 1000 },
    ]);
    const res = await service.paymentMethods(U);
    expect(res[0]).toEqual({
      method: 'cash',
      currency: 'KES',
      count: 3,
      total_amount: '3000.00',
      percentage: 75,
    });
    expect(res[1].percentage).toBe(25);
  });

  it('paymentMethods rolls up only settled (status:completed) payments', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    await service.paymentMethods(U);
    const sql = dataRawCalls()[0][0].strings.join('?');
    expect(sql).toContain("p.status = 'completed'");
  });

  it('paymentAnalytics derives pending/overdue from total - paid', async () => {
    prisma.invoices.aggregate.mockImplementation((arg: any) => {
      const st = arg.where.status;
      if (st === 'overdue')
        return Promise.resolve({ _sum: { total_amount: 3000, amount_paid: 1000 } }); // prettier-ignore
      // collected = Σ amount_paid over non-cancelled invoices (R18 ledger source)
      if (st && st.not === 'cancelled')
        return Promise.resolve({ _sum: { amount_paid: 8000 } });
      // pending = OUTSTANDING invoices (total - paid)
      return Promise.resolve({
        _sum: { total_amount: 5000, amount_paid: 1000 },
      });
    });
    prisma.$queryRaw
      .mockResolvedValueOnce([{ method: 'cash', count: 2, amount: 8000 }])
      .mockResolvedValueOnce([{ days: '4.2' }]);
    const res = await service.paymentAnalytics(U);
    expect(res.total_collected).toBe('8000.00');
    expect(res.total_pending).toBe('4000.00'); // 5000 - 1000
    expect(res.total_overdue).toBe('2000.00'); // 3000 - 1000
    expect(res.avg_payment_time_days).toBe(4.2);
    expect(res.payment_method_breakdown).toEqual([
      { method: 'cash', amount: '8000.00', count: 2 },
    ]);
    // The method breakdown is a collected-money rollup: only settled rows.
    expect(dataRawCalls()[0][0].strings.join('?')).toContain(
      "p.status = 'completed'",
    );
  });

  describe('REGRESSION: every aggregate is narrowed to ONE currency', () => {
    it('INV-MONEY-003 excludes foreign and unknown units from a labelled collection total', async () => {
      // This delegate obeys the actual query predicate instead of returning an
      // already scoped sum regardless of what production asks.
      const rows = [
        { currency: 'KES', total_amount: 300000, amount_paid: 150000 },
        { currency: 'USD', total_amount: 10000, amount_paid: 10000 },
        { currency: null, total_amount: 90000, amount_paid: 90000 },
      ];
      prisma.invoices.aggregate.mockImplementation(
        async ({
          where,
        }: {
          where: { currency?: { equals: string; mode: string } };
        }) => {
          const selected = rows.filter(
            (row) =>
              !where.currency ||
              row.currency?.toLowerCase() ===
                where.currency.equals.toLowerCase(),
          );
          return {
            _sum: {
              total_amount: selected.reduce(
                (sum, row) => sum + row.total_amount,
                0,
              ),
              amount_paid: selected.reduce(
                (sum, row) => sum + row.amount_paid,
                0,
              ),
            },
          };
        },
      );
      await expect(service.collectionRate(U)).resolves.toEqual({
        currency: 'KES',
        total_invoiced: '300000.00',
        total_collected: '150000.00',
        collection_rate: 50,
      });
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'USD' });
      await expect(service.collectionRate(U)).resolves.toEqual({
        currency: 'USD',
        total_invoiced: '10000.00',
        total_collected: '10000.00',
        collection_rate: 100,
      });
    });

    // invoices.currency / payments.currency are `String? @default("KES")` and
    // tenants.currency is `String @default("KES")`, so a tenant that switched
    // units holds legacy KES/NULL rows alongside new ones. Summing both
    // produced a scalar in no currency, which the portal then labelled with the
    // tenant's own symbol. These pin the predicate on every path.
    const rawSql = (call: number) => {
      const q = dataRawCalls()[call][0];
      return { text: q.strings.join('?'), values: q.values as unknown[] };
    };

    it('monthlyRevenue narrows the raw payment sum', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await service.monthlyRevenue(U);
      const { text, values } = rawSql(0);
      expect(text).toContain('p.currency');
      expect(values).toContain('NGN');
    });

    it('monthlyRevenue never folds legacy NULL rows into a KES tenant (FR-009)', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await service.monthlyRevenue(U);
      // An unrecorded unit is not assumed to be the tenant's; only exact
      // KES rows are summed.
      const { text, values } = rawSql(0);
      expect(text).toContain('p.currency');
      expect(values).toContain('KES');
      expect(text).not.toContain('p.currency IS NULL');
    });

    it('avgInvoice narrows the invoice aggregate', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'GHS' });
      prisma.$queryRaw.mockResolvedValueOnce([{}]);
      await service.avgInvoice(U);
      const { text, values } = rawSql(0);
      expect(text).toContain('i.currency');
      expect(values).toContain('GHS');
      expect(text).not.toContain('i.currency IS NULL');
    });

    it('mrr passes the unit to both month sums', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'ZAR' });
      prisma.$queryRaw
        .mockResolvedValueOnce([{ amount: 1 }])
        .mockResolvedValueOnce([{ amount: 1 }]);
      const res = await service.mrr(U);
      expect(res.currency).toBe('ZAR');
      expect(rawSql(0).values).toContain('ZAR');
      expect(rawSql(1).values).toContain('ZAR');
    });

    it('collectionRate narrows its aggregate', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: 100, amount_paid: 50 },
      });
      const res = await service.collectionRate(U);
      expect(res.currency).toBe('NGN');
      expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            currency: { equals: 'NGN', mode: 'insensitive' },
          }),
        }),
      );
    });

    it('paymentMethods narrows the method rollup', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await service.paymentMethods(U);
      expect(rawSql(0).values).toContain('NGN');
    });

    it('paymentAnalytics narrows all three invoice sums and the timing average', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });
      prisma.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 0, amount_paid: 0 },
      });
      prisma.$queryRaw
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ days: 0 }]);
      const res = await service.paymentAnalytics(U);
      expect(res.currency).toBe('NGN');
      expect(prisma.invoices.aggregate).toHaveBeenCalledTimes(2);
      for (const call of prisma.invoices.aggregate.mock.calls) {
        expect(call[0].where).toEqual(
          expect.objectContaining({
            currency: { equals: 'NGN', mode: 'insensitive' },
          }),
        );
      }
      // The settlement-timing average joins payments; it must be narrowed too,
      // or a NGN school's "days to pay" is averaged over KES settlements.
      const timing = dataRawCalls().find(([query]) =>
        query.strings.join('?').includes(' AS days'),
      )![0];
      expect(timing.strings.join('?')).toContain('p.currency');
      expect(timing.values).toContain('NGN');
    });

    it('FR-009: refuses when the tenant row has no currency instead of assuming KES', async () => {
      prisma.tenants.findUnique.mockResolvedValue({ currency: null });
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await expect(service.paymentMethods(U)).rejects.toMatchObject({
        code: 'FINANCE.CURRENCY.UNRESOLVED',
        status: 422,
      });
      expect(dataRawCalls()).toHaveLength(0);
    });
  });

  describe('REGRESSION: every endpoint preserves the authorizing school scope', () => {
    const schoolScope = {
      tenantWide: false,
      organizationIds: ['00000000-0000-0000-0000-0000000000aa'],
    };
    const expectRawScoped = (call: number) => {
      const query = dataRawCalls()[call][0];
      expect(query.strings.join('?')).toContain(
        'scope_student.organization_id',
      );
      expect(query.values).toContain(schoolScope.organizationIds[0]);
    };

    it('scopes monthly revenue', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await service.monthlyRevenue(U, schoolScope);
      expect(dataRawCalls()).toHaveLength(1);
      expectRawScoped(0);
    });

    it('scopes both MRR settlement windows', async () => {
      prisma.$queryRaw
        .mockResolvedValueOnce([{ amount: 1 }])
        .mockResolvedValueOnce([{ amount: 1 }]);
      await service.mrr(U, schoolScope);
      expect(dataRawCalls()).toHaveLength(2);
      expectRawScoped(0);
      expectRawScoped(1);
    });

    it('scopes average invoice and collection-rate obligations', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([{}]);
      prisma.invoices.aggregate.mockResolvedValueOnce({
        _sum: { total_amount: 0, amount_paid: 0 },
      });
      await service.avgInvoice(U, schoolScope);
      await service.collectionRate(U, schoolScope);
      expectRawScoped(0);
      expect(
        JSON.stringify(prisma.invoices.aggregate.mock.calls[0][0].where),
      ).toContain(schoolScope.organizationIds[0]);
    });

    it('scopes the standalone payment-method rollup', async () => {
      prisma.$queryRaw.mockResolvedValueOnce([]);
      await service.paymentMethods(U, schoolScope);
      expect(dataRawCalls()).toHaveLength(1);
      expectRawScoped(0);
    });

    it('scopes every payment-analytics obligation and settlement projection', async () => {
      prisma.invoices.aggregate.mockResolvedValue({
        _sum: { total_amount: 0, amount_paid: 0 },
      });
      prisma.$queryRaw
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ days: 0 }]);
      await service.paymentAnalytics(U, undefined, schoolScope);
      expect(prisma.invoices.aggregate.mock.calls).toHaveLength(2);
      for (const call of prisma.invoices.aggregate.mock.calls) {
        expect(JSON.stringify(call[0].where)).toContain(
          schoolScope.organizationIds[0],
        );
      }
      expectRawScoped(0);
      expectRawScoped(1);
    });
  });

  it('the empty payload carries no currency, since "no school" is not "0 KES"', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect((await service.paymentAnalytics(U)).currency).toBeNull();
    expect((await service.mrr(U)).currency).toBeNull();
    expect((await service.avgInvoice(U)).currency).toBeNull();
    expect((await service.collectionRate(U)).currency).toBeNull();
  });

  it('every method degrades safely without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValue(null);
    expect(await service.monthlyRevenue(U)).toEqual([]);
    expect((await service.mrr(U)).current_mrr).toBe('0.00');
    expect((await service.avgInvoice(U)).total_invoices).toBe(0);
    expect((await service.collectionRate(U)).collection_rate).toBe(0);
    expect(await service.paymentMethods(U)).toEqual([]);
    expect((await service.paymentAnalytics(U)).total_collected).toBe('0.00');
  });
});
