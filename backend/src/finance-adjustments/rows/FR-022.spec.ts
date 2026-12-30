import { FinanceReportsService, resolveAsOf } from '../finance-reports.service';
import { prismaMock, principal, settlementRow } from './row-fixtures';

describe('FR-022 report projection: complete currency-grouped totals independent of paging', () => {
  it('totals come from the whole cohort while rows are one page', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 900000n } },
      { currency: 'UGX', _sum: { amount_minor: 5000n } },
    ]);
    prisma.ledger_settlements.count.mockResolvedValue(30);
    prisma.ledger_settlements.findMany.mockResolvedValue([
      settlementRow(),
      settlementRow({ id: 'z' }),
    ]);
    const res = await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      {
        as_of: '2026-11-01T00:00:00Z',
        limit: 1,
      },
    );
    expect(res.rows).toHaveLength(1);
    expect(res.next_cursor).not.toBeNull();
    expect(res.settlement_count).toBe(30);
    expect(res.currency_groups.map((g) => g.currency)).toEqual(['KES', 'UGX']);
    expect(res.currency_groups[0].settled.amount).toBe('9000.00');
    expect(res.completeness).toBe('COMPLETE');
  });

  it('disputed and indeterminate amounts are untracked, never reported as zero', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 1n } },
    ]);
    const res = await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      { as_of: '2026-11-01T00:00:00Z' },
    );
    expect(res.untracked_states).toEqual(['disputed', 'indeterminate']);
    expect(res.currency_groups[0].disputed).toBeNull();
  });

  it('a cursor without its as-of is refused', () => {
    expect(() => resolveAsOf(undefined, 'abc')).toThrow();
    expect(() => resolveAsOf('2999-01-01T00:00:00Z', undefined)).toThrow();
  });
});
