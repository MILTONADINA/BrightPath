import { PrismaService } from '../prisma/prisma.service';
import { procurementAnalytics } from './finance-procurement-analytics.helper';

/**
 * The Procurement → Analytics tab rendered four literals typed into the JSX:
 *   formatCurrency(2450000)  "Monthly Spending"   + "72% of quarterly budget"
 *   "3.2 days"               "Average Processing Time"
 *   "Office Supplies"        "Top Category" + "32% of total purchases"
 *   formatCurrency(156000)   "Savings Achieved"
 * No request was made and no row was read, so every school on the platform saw
 * the same invented spend. These pin the three panels that real rows can now
 * answer; "savings achieved" and the budget percentage were deleted rather than
 * approximated, because the schema has neither a budget nor a baseline price.
 */
describe('procurementAnalytics', () => {
  const TENANT = 'tenant-1';
  const NOW = new Date('2026-03-17T12:00:00.000Z');

  const prismaWith = (overrides: Record<string, unknown> = {}) =>
    ({
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'NGN' }) },
      purchase_orders: {
        aggregate: jest
          .fn()
          .mockResolvedValue({ _sum: { total_amount: '125000.50' } }),
      },
      purchase_requisitions: {
        groupBy: jest.fn().mockResolvedValue([
          { category: 'Stationery', _count: { _all: 3 } },
          { category: 'ICT', _count: { _all: 7 } },
        ]),
        count: jest.fn().mockResolvedValue(10),
      },
      $queryRaw: jest.fn().mockResolvedValue([{ days: '4.25' }]),
      ...overrides,
    }) as unknown as PrismaService;

  it('reports the tenant currency instead of assuming KES', async () => {
    // purchase_orders/purchase_requisitions carry NO currency column, so the
    // tenant's configured unit is the only correct label for these figures.
    const res = await procurementAnalytics(prismaWith(), TENANT, NOW);
    expect(res.currency).toBe('NGN');
  });

  it('sums this calendar month, not all time', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, NOW);
    expect(prisma.purchase_orders.aggregate).toHaveBeenCalledWith({
      where: {
        tenant_id: TENANT,
        status: { not: 'cancelled' },
        order_date: { gte: new Date('2026-03-01T00:00:00.000Z') },
      },
      _sum: { total_amount: true },
    });
  });

  it('excludes cancelled orders from monthly spend', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, NOW);
    const call = (prisma.purchase_orders.aggregate as jest.Mock).mock
      .calls[0][0];
    expect(call.where.status).toEqual({ not: 'cancelled' });
  });

  it('converts the Decimal spend without float drift', async () => {
    const res = await procurementAnalytics(prismaWith(), TENANT, NOW);
    expect(res.monthlySpend).toBe(125000.5);
  });

  it('rounds the approval lead time to one decimal', async () => {
    const res = await procurementAnalytics(prismaWith(), TENANT, NOW);
    expect(res.avgApprovalDays).toBe(4.3);
  });

  it('says "we cannot tell" rather than 0 days when nothing was approved', async () => {
    const res = await procurementAnalytics(
      prismaWith({ $queryRaw: jest.fn().mockResolvedValue([{ days: null }]) }),
      TENANT,
      NOW,
    );
    // 0 would read as "approved instantly"; null renders as "—".
    expect(res.avgApprovalDays).toBeNull();
  });

  it('ranks the top category by count and states its real share', async () => {
    const res = await procurementAnalytics(prismaWith(), TENANT, NOW);
    expect(res.topCategory).toEqual({
      category: 'ICT',
      count: 7,
      percentage: 70,
    });
  });

  it('returns no top category when the tenant has no requisitions', async () => {
    const res = await procurementAnalytics(
      prismaWith({
        purchase_requisitions: {
          groupBy: jest.fn().mockResolvedValue([]),
          count: jest.fn().mockResolvedValue(0),
        },
      }),
      TENANT,
      NOW,
    );
    expect(res.topCategory).toBeNull();
    expect(res.totalRequisitions).toBe(0);
  });

  it('scopes every read by tenant — Prisma bypasses RLS', async () => {
    const prisma = prismaWith();
    await procurementAnalytics(prisma, TENANT, NOW);
    expect(
      (prisma.purchase_orders.aggregate as jest.Mock).mock.calls[0][0].where
        .tenant_id,
    ).toBe(TENANT);
    expect(
      (prisma.purchase_requisitions.groupBy as jest.Mock).mock.calls[0][0]
        .where,
    ).toEqual({ tenant_id: TENANT });
    expect(
      (prisma.purchase_requisitions.count as jest.Mock).mock.calls[0][0].where,
    ).toEqual({ tenant_id: TENANT });
    const sql = (prisma.$queryRaw as jest.Mock).mock.calls[0][0];
    expect(sql.values).toContain(TENANT);
  });
});
