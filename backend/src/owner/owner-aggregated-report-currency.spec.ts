import { ErrorCode } from '../common/errors/error-codes';
import { Prisma } from '@prisma/client';
import { OwnerAggregatedReportService } from './owner-aggregated-report.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * INV-MONEY-003 — a cross-currency aggregate MUST NOT be shown as one amount.
 *
 * `invoices.currency` is per ROW. GET /owner/analytics/aggregated-report summed
 * `amount_paid` with no currency predicate — in the Prisma aggregate AND in the
 * raw monthly bucket — and published `total_revenue` / `revenue_trend[].amount`
 * with no denomination at all, so an owner whose schools invoice in KES and USD
 * received their raw addition and no client could render it correctly.
 */
describe('OwnerAggregatedReportService — one denomination (INV-MONEY-003)', () => {
  const tenantId = 'tenant-1';
  let prisma: {
    students: { count: jest.Mock };
    staff: { count: jest.Mock };
    schools: { count: jest.Mock };
    tenants: { findUnique: jest.Mock };
    user_roles: { findMany: jest.Mock };
    invoices: { aggregate: jest.Mock };
    $queryRaw: jest.Mock;
  };
  let service: OwnerAggregatedReportService;

  beforeEach(() => {
    prisma = {
      students: { count: jest.fn().mockResolvedValue(0) },
      staff: { count: jest.fn().mockResolvedValue(0) },
      schools: { count: jest.fn().mockResolvedValue(0) },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      user_roles: { findMany: jest.fn() },
      invoices: {
        aggregate: jest.fn().mockResolvedValue({
          _sum: { amount_paid: 300000, total_amount: 400000 },
        }),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    service = new OwnerAggregatedReportService(
      prisma as unknown as PrismaService,
    );
  });

  const revenueSql = (): Prisma.Sql =>
    prisma.$queryRaw.mock.calls
      .map((call) => call[0] as Prisma.Sql)
      .find((sql) => sql.text.includes('SUM(amount_paid)')) as Prisma.Sql;

  it('narrows the totals to the tenant currency and says which', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });

    const report = await service.getAggregatedReport(tenantId);

    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          currency: { equals: 'NGN', mode: 'insensitive' },
        }),
      }),
    );
    // Without this key the number is unrenderable — the defect the clause names.
    expect(report.currency).toBe('NGN');
    expect(report.total_revenue).toBe('300000.00');
  });

  it('narrows the monthly trend with the same normalized denomination predicate', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'NGN' });

    await service.getAggregatedReport(tenantId);

    const sql = revenueSql();
    // Legacy rows can contain lower-case or padded codes. The Prisma total is
    // case-insensitive, so its raw-SQL trend twin must normalize identically.
    expect(sql.text).toContain('upper(btrim(invoices.currency)) =');
    expect(sql.values).toContain('NGN');
  });

  // Feature 19 FR-009 (BP-GLOBAL-AC-006): no compiled-in currency. A NULL
  // row is unresolved and is never folded into the KES total.
  it('never folds a legacy NULL currency into the KES total', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ currency: 'KES' });

    const report = await service.getAggregatedReport(tenantId);

    const where = prisma.invoices.aggregate.mock.calls.at(-1)?.[0].where;
    expect(where.currency).toEqual({ equals: 'KES', mode: 'insensitive' });
    expect(where.OR).toBeUndefined();
    expect(revenueSql().text).not.toContain('invoices.currency IS NULL');
    expect(revenueSql().text).toContain('upper(btrim(invoices.currency)) =');
    expect(report.currency).toBe('KES');
  });

  it('refuses with FINANCE.CURRENCY.UNRESOLVED when the tenant has no currency', async () => {
    prisma.tenants.findUnique.mockResolvedValue(null);

    await expect(service.getAggregatedReport(tenantId)).rejects.toMatchObject({
      code: ErrorCode.FINANCE_CURRENCY_UNRESOLVED,
    });
    expect(prisma.invoices.aggregate).not.toHaveBeenCalled();
  });

  it('limits every ORG_ADMIN aggregate to its same-row organization scope', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'org_admin', organization_id: 'org-a' },
      { role: 'teacher', organization_id: 'org-b' },
    ]);

    await service.getAggregatedReport(tenantId, undefined, 'org-admin-1');

    for (const counter of [
      prisma.students.count,
      prisma.staff.count,
      prisma.schools.count,
    ]) {
      expect(counter).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: tenantId,
            organization_id: { in: ['org-a'] },
          }),
        }),
      );
    }
    expect(prisma.invoices.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: { in: ['org-a'] },
        }),
      }),
    );
    const trendSql = prisma.$queryRaw.mock.calls.map(
      (call) => call[0] as Prisma.Sql,
    );
    expect(trendSql.every((sql) => sql.values.includes('org-a'))).toBe(true);
    expect(trendSql.some((sql) => sql.values.includes('org-b'))).toBe(false);
  });
});
