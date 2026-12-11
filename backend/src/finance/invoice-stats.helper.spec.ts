import { Prisma } from '@prisma/client';
import { computeInvoiceStats, emptyInvoiceStats } from './invoice-stats.helper';
import { PrismaService } from '../prisma/prisma.service';

describe('computeInvoiceStats — coherent exact summary', () => {
  const TENANT = '00000000-0000-4000-8000-000000000001';

  function makePrisma(
    tenantCurrency: string | null = 'KES',
    row: Record<string, unknown> = {},
  ) {
    const $queryRaw = jest.fn().mockResolvedValue([
      {
        total_invoiced: '0',
        total_collected: '0',
        total_invoices: 0,
        paid_count: 0,
        pending_count: 0,
        overdue_count: 0,
        ...row,
      },
    ]);
    const prisma = {
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ currency: tenantCurrency }),
      },
      $queryRaw,
    } as unknown as PrismaService;
    (prisma as any).$transaction = jest.fn(
      (operation: (tx: unknown) => unknown) => operation(prisma),
    );
    return {
      prisma,
      $queryRaw,
    };
  }

  it('gets money and every status count from one SQL snapshot', async () => {
    const { prisma, $queryRaw } = makePrisma('NGN', {
      total_invoiced: new Prisma.Decimal('100000.00'),
      total_collected: new Prisma.Decimal('60000.00'),
      total_invoices: 25,
      paid_count: 10,
      pending_count: 8,
      overdue_count: 3,
    });

    await expect(computeInvoiceStats(prisma, TENANT)).resolves.toEqual({
      currency: 'NGN',
      totalInvoiced: '100000.00',
      totalCollected: '60000.00',
      totalPending: '40000.00',
      totalInvoices: 25,
      paidCount: 10,
      pendingCount: 8,
      overdueCount: 3,
    });
    expect($queryRaw).toHaveBeenCalledTimes(2);
    const query = $queryRaw.mock.calls.at(-1)![0] as {
      strings: string[];
      values: unknown[];
    };
    const sql = query.strings.join('?');
    expect(sql).toContain('COUNT(*) FILTER');
    expect(sql).toContain("ELSE i.status END = 'paid'");
    expect(sql).toContain("i.status = 'overdue'");
    expect(query.values).toContain('NGN');
  });

  it('FR-009: refuses a tenant with no currency instead of assuming KES or folding NULL rows', async () => {
    const { prisma, $queryRaw } = makePrisma(null);
    await expect(computeInvoiceStats(prisma, TENANT)).rejects.toMatchObject({
      code: 'FINANCE.CURRENCY.UNRESOLVED',
      status: 422,
    });
    expect($queryRaw).not.toHaveBeenCalled();
  });

  it('FR-009: sums only rows in the tenant unit, never legacy NULL-currency rows', async () => {
    const { prisma, $queryRaw } = makePrisma('KES');
    const result = await computeInvoiceStats(prisma, TENANT);
    expect(result.currency).toBe('KES');
    const query = $queryRaw.mock.calls.at(-1)![0] as {
      strings: string[];
      values: unknown[];
    };
    expect(query.strings.join('?')).not.toContain('i.currency IS NULL');
    expect(query.values).toContain('KES');
  });

  it('binds organization and dates into the same statement as every result', async () => {
    const { prisma, $queryRaw } = makePrisma();
    await computeInvoiceStats(prisma, TENANT, {
      organizationId: '00000000-0000-4000-8000-000000000002',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    });
    const query = $queryRaw.mock.calls.at(-1)![0] as {
      strings: string[];
      values: unknown[];
    };
    const sql = query.strings.join('?');
    expect(sql).toContain('i.organization_id');
    expect(sql).toContain('i.issue_date >=');
    expect(sql).toContain('i.issue_date <=');
    expect(query.values).toContainEqual(new Date('2026-03-01T00:00:00.000Z'));
  });

  it('subtracts with Decimal and always serializes fixed strings', async () => {
    const { prisma } = makePrisma('KES', {
      total_invoiced: '0.30',
      total_collected: '0.20',
      total_invoices: 1,
    });
    const result = await computeInvoiceStats(prisma, TENANT);
    expect(result.totalPending).toBe('0.10');
    expect(result.totalInvoiced).toBe('0.30');
  });

  it('fails closed instead of publishing negative outstanding money', async () => {
    const { prisma } = makePrisma('KES', {
      total_invoiced: '10.00',
      total_collected: '10.01',
      total_invoices: 1,
      paid_count: 1,
    });

    await expect(computeInvoiceStats(prisma, TENANT)).rejects.toThrow(
      /ledger is internally inconsistent/,
    );
  });

  it('emptyInvoiceStats names no denomination but keeps exact money shape', () => {
    expect(emptyInvoiceStats()).toMatchObject({
      currency: null,
      totalInvoiced: '0.00',
      totalCollected: '0.00',
      totalPending: '0.00',
    });
  });
});
