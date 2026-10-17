import { ForbiddenException } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { PrismaService } from '../prisma/prisma.service';
import { procurementAnalytics } from './finance-procurement-analytics.helper';

describe('procurementAnalytics', () => {
  const TENANT = 'tenant-1';
  const NOW = new Date('2026-03-17T12:00:00.000Z');
  const SCHOOL: ActorOrganizationScope = {
    tenantWide: false,
    organizationIds: ['org-1'],
  };
  const TENANT_WIDE: ActorOrganizationScope = {
    tenantWide: true,
    organizationIds: [],
  };

  const prismaWith = (overrides: Record<string, unknown> = {}) => {
    const raw = jest.fn().mockImplementation((sql: { strings: string[] }) =>
      sql.strings.join('').includes('FROM purchase_orders')
        ? [
            { unit_code: 'NGN', amount: '125000.50', row_count: 2n },
            { unit_code: null, amount: '25.00', row_count: 1n },
          ]
        : [{ days: '4.25' }],
    );
    return {
      tenants: {
        findUnique: jest
          .fn()
          .mockImplementation(({ select }) =>
            select.timezone
              ? { timezone: 'Africa/Lagos' }
              : { currency: 'NGN' },
          ),
      },
      purchase_requisitions: {
        groupBy: jest.fn().mockResolvedValue([
          { category: 'Stationery', _count: { _all: 3 } },
          { category: 'ICT', _count: { _all: 7 } },
        ]),
        count: jest.fn().mockResolvedValue(10),
      },
      $queryRaw: raw,
      ...overrides,
    } as unknown as PrismaService;
  };

  it('uses the current tenant currency only for future creation', async () => {
    const result = await procurementAnalytics(
      prismaWith(),
      TENANT,
      SCHOOL,
      NOW,
    );
    expect(result.creationCurrency).toBe('NGN');
  });

  it('returns immutable row-currency buckets as exact decimal strings', async () => {
    const prisma = prismaWith();
    const result = await procurementAnalytics(prisma, TENANT, SCHOOL, NOW);
    expect(result.monthlySpendByCurrency).toEqual([
      { currency: 'NGN', amount: '125000.50' },
    ]);
    expect(result.unmeasuredMonthlyOrders).toBe(1);
  });

  it('never crosses an IEEE-754 number for an unbounded Decimal sum', async () => {
    const prisma = prismaWith();
    (prisma.$queryRaw as jest.Mock).mockImplementation(
      (sql: { strings: string[] }) =>
        sql.strings.join('').includes('FROM purchase_orders')
          ? [{ unit_code: 'USD', amount: '90071992547409.91', row_count: 4n }]
          : [{ days: null }],
    );
    const result = await procurementAnalytics(prisma, TENANT, SCHOOL, NOW);
    expect(result.monthlySpendByCurrency).toEqual([
      { currency: 'USD', amount: '90071992547409.91' },
    ]);
  });

  it('reads a row unit without requiring the pending physical column', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, SCHOOL, NOW);
    const spendSql = (prisma.$queryRaw as jest.Mock).mock.calls[0][0];
    const source = spendSql.strings.join('');
    expect(source).toContain('to_jsonb(po)->>');
    expect(source).toContain('COUNT(*)::bigint AS row_count');
    expect(source).toContain('GROUP BY 1');
    expect(source).not.toMatch(/\b(?:po\.)?currency\b/);
    expect(
      spendSql.values.filter((value: unknown) => value === 'currency'),
    ).toHaveLength(1);
  });

  it('uses a tenant-local @db.Date month and an exclusive upper bound', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(
      prisma,
      TENANT,
      SCHOOL,
      new Date('2026-02-28T23:30:00.000Z'), // March 1 in Africa/Lagos
    );
    const spendSql = (prisma.$queryRaw as jest.Mock).mock.calls[0][0];
    expect(spendSql.strings.join('')).toContain('order_date >= ');
    expect(spendSql.strings.join('')).toContain('order_date < ');
    expect(spendSql.values).toContainEqual(
      new Date('2026-03-01T00:00:00.000Z'),
    );
    expect(spendSql.values).toContainEqual(
      new Date('2026-04-01T00:00:00.000Z'),
    );
  });

  it('binds same-row school scope to every ORM and raw read', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, SCHOOL, NOW);
    expect(
      (prisma.purchase_requisitions.groupBy as jest.Mock).mock.calls[0][0]
        .where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: { in: ['org-1'] },
    });
    expect(
      (prisma.purchase_requisitions.count as jest.Mock).mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: { in: ['org-1'] },
    });
    for (const [sql] of (prisma.$queryRaw as jest.Mock).mock.calls) {
      expect(sql.values).toContain(TENANT);
      expect(sql.values).toContain('org-1');
    }
  });

  it('preserves a genuinely tenant-wide role without inventing a school filter', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, TENANT_WIDE, NOW);
    expect(
      (prisma.purchase_requisitions.count as jest.Mock).mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT });
    for (const [sql] of (prisma.$queryRaw as jest.Mock).mock.calls) {
      expect(sql.values).not.toContain('org-1');
    }
  });

  it('fails closed when no same-row organization scope reaches the service', async () => {
    await expect(
      procurementAnalytics(prismaWith(), TENANT, undefined, NOW),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rounds non-money approval days and reports real category share', async () => {
    const result = await procurementAnalytics(
      prismaWith(),
      TENANT,
      SCHOOL,
      NOW,
    );
    expect(result.avgApprovalDays).toBe(4.3);
    expect(result.topCategory).toEqual({
      category: 'ICT',
      count: 7,
      percentage: 70,
    });
  });

  it('reports unknown approval timing and no category honestly', async () => {
    const prisma = prismaWith({
      purchase_requisitions: {
        groupBy: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
      },
    });
    (prisma.$queryRaw as jest.Mock).mockImplementation(
      (sql: { strings: string[] }) =>
        sql.strings.join('').includes('FROM purchase_orders')
          ? []
          : [{ days: null }],
    );
    const result = await procurementAnalytics(prisma, TENANT, SCHOOL, NOW);
    expect(result.avgApprovalDays).toBeNull();
    expect(result.topCategory).toBeNull();
    expect(result.totalRequisitions).toBe(0);
  });
});
