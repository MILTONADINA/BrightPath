import { Prisma } from '@prisma/client';
import { computeInvoiceStats, emptyInvoiceStats } from './invoice-stats.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Money is per-currency in this codebase. `invoices.currency` is a per-row
 * ISO-4217 code and a tenant can hold KES, NGN and USD invoices at once, so a
 * cross-currency Σ is a unitless scalar that the portal then labels as money.
 *
 * These tests pin BOTH halves of the honest shape:
 *   1. the aggregate is scoped to ONE currency (the tenant's), and
 *   2. the response names that currency so nobody has to guess a symbol.
 */
describe('computeInvoiceStats — per-currency aggregate', () => {
  const TENANT = 'tenant-1';

  function makePrisma(overrides: {
    tenantCurrency?: string | null;
    sum?: { total_amount: unknown; amount_paid: unknown };
    count?: number;
    counts?: number[];
  }) {
    const counts = overrides.counts ?? [0, 0, 0];
    let countCall = 0;
    return {
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue(
            overrides.tenantCurrency === undefined
              ? { currency: 'KES' }
              : { currency: overrides.tenantCurrency },
          ),
      },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: overrides.sum ?? { total_amount: null, amount_paid: null },
          _count: { id: overrides.count ?? 0 },
        }),
        count: jest.fn().mockImplementation(() => {
          const value = counts[countCall] ?? 0;
          countCall += 1;
          return Promise.resolve(value);
        }),
      },
    } as unknown as PrismaService & {
      tenants: { findUnique: jest.Mock };
      invoices: { aggregate: jest.Mock; count: jest.Mock };
    };
  }

  it('restricts the Σ to the tenant currency so KES and USD invoices are never added together', async () => {
    const prisma = makePrisma({ tenantCurrency: 'NGN' });

    await computeInvoiceStats(prisma, TENANT);

    const aggWhere = prisma.invoices.aggregate.mock.calls[0][0].where;
    // A non-default currency matches that code EXACTLY — a USD or KES row must
    // not fall into an NGN tenant's total.
    expect(aggWhere.currency).toEqual({
      equals: 'NGN',
      mode: 'insensitive',
    });
    expect(aggWhere.OR).toBeUndefined();
    expect(aggWhere.tenant_id).toBe(TENANT);
  });

  it('counts legacy NULL-currency rows as KES for a KES tenant (the invoices column default)', async () => {
    const prisma = makePrisma({ tenantCurrency: 'KES' });

    await computeInvoiceStats(prisma, TENANT);

    const aggWhere = prisma.invoices.aggregate.mock.calls[0][0].where;
    expect(aggWhere.OR).toEqual([
      { currency: { equals: 'KES', mode: 'insensitive' } },
      { currency: null },
    ]);
  });

  it('falls back to the platform default currency when the tenant row has none', async () => {
    const prisma = makePrisma({ tenantCurrency: null });

    const stats = await computeInvoiceStats(prisma, TENANT);

    expect(stats.currency).toBe('KES');
  });

  it('applies the same currency filter to every count so the cards describe one population', async () => {
    const prisma = makePrisma({ tenantCurrency: 'USD', counts: [4, 3, 2] });

    const stats = await computeInvoiceStats(prisma, TENANT);

    expect(prisma.invoices.count).toHaveBeenCalledTimes(3);
    for (const call of prisma.invoices.count.mock.calls) {
      expect(call[0].where.currency).toEqual({
        equals: 'USD',
        mode: 'insensitive',
      });
    }
    expect(stats.paidCount).toBe(4);
    expect(stats.pendingCount).toBe(3);
    expect(stats.overdueCount).toBe(2);
  });

  it('counts pending and partial obligations, never draft, in pendingCount', async () => {
    const prisma = makePrisma({ tenantCurrency: 'KES' });

    await computeInvoiceStats(prisma, TENANT);

    const pendingWhere = prisma.invoices.count.mock.calls[1][0].where;
    // Pin the externally meaningful cohort instead of recomputing the helper's
    // filter from its production constant (INV-VERIFY-023).
    expect(pendingWhere.status).toEqual({ in: ['pending', 'partial'] });
    expect(pendingWhere.status.in).toContain('partial');
    expect(pendingWhere.status.in).not.toContain('draft');
    // Overdue has its own card/count and is not double-classified as pending.
    expect(pendingWhere.status.in).not.toContain('overdue');
  });

  it('applies one organization and issue-date cohort to every sum and count', async () => {
    const prisma = makePrisma({ tenantCurrency: 'KES' });
    await computeInvoiceStats(prisma, TENANT, {
      organizationId: 'school-a',
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    });

    const calls = [
      prisma.invoices.aggregate.mock.calls[0],
      ...prisma.invoices.count.mock.calls,
    ];
    expect(calls).toHaveLength(4);
    for (const [args] of calls) {
      expect(args.where).toMatchObject({
        tenant_id: TENANT,
        AND: [
          {
            OR: [
              { organization_id: { in: ['school-a'] } },
              {
                organization_id: null,
                students: {
                  is: { organization_id: { in: ['school-a'] } },
                },
              },
            ],
          },
        ],
        issue_date: {
          gte: new Date('2026-03-01T00:00:00.000Z'),
          lte: new Date('2026-03-31T00:00:00.000Z'),
        },
      });
    }
  });

  it('returns the currency the money fields are denominated in', async () => {
    const prisma = makePrisma({
      tenantCurrency: 'NGN',
      sum: {
        total_amount: new Prisma.Decimal('100000'),
        amount_paid: new Prisma.Decimal('60000'),
      },
      count: 25,
      counts: [10, 8, 3],
    });

    const stats = await computeInvoiceStats(prisma, TENANT);

    expect(stats).toEqual({
      currency: 'NGN',
      totalInvoiced: 100000,
      totalCollected: 60000,
      totalPending: 40000,
      totalInvoices: 25,
      paidCount: 10,
      pendingCount: 8,
      overdueCount: 3,
    });
  });

  it('subtracts in Decimal so totalPending carries no float error', async () => {
    const prisma = makePrisma({
      sum: {
        total_amount: new Prisma.Decimal('0.30'),
        amount_paid: new Prisma.Decimal('0.20'),
      },
      count: 1,
    });

    const stats = await computeInvoiceStats(prisma, TENANT);

    // 0.30 - 0.20 in float is 0.09999999999999998.
    expect(stats.totalPending).toBe(0.1);
  });

  it('emptyInvoiceStats names no currency — there is no ledger to denominate', () => {
    expect(emptyInvoiceStats().currency).toBeNull();
    expect(emptyInvoiceStats().totalInvoiced).toBe(0);
  });
});
