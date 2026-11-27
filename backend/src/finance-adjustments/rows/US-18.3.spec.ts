import { FinanceReportsService } from '../finance-reports.service';
import { prismaMock, principal, PAYER } from './row-fixtures';

describe('US-18.3 view reports reconciled to one complete cohort', () => {
  it('a payer projection is currency-grouped with pending separated from settled', async () => {
    const prisma = prismaMock();
    prisma.ledger_settlements.groupBy.mockResolvedValue([
      { currency: 'KES', _sum: { amount_minor: 50000n } },
    ]);
    prisma.ledger_corrections.groupBy
      .mockResolvedValueOnce([
        {
          currency: 'KES',
          _sum: { amount_minor: 10000n },
          _count: { _all: 1 },
        },
      ])
      .mockResolvedValueOnce([
        { currency: 'KES', _sum: { amount_minor: 5000n }, _count: { _all: 1 } },
      ]);
    const res = await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      {
        as_of: '2026-11-01T00:00:00Z',
        payer_ref: PAYER,
      },
    );
    const kes = res.currency_groups[0];
    expect(kes.net_settled.amount).toBe('400.00');
    expect(kes.pending_adjustments.amount).toBe('50.00');
    const where = prisma.ledger_settlements.groupBy.mock.calls[0][0].where;
    expect(where.payer_ref).toBe(PAYER);
  });

  it('runs the totals and the page in one repeatable-read snapshot', async () => {
    const prisma = prismaMock();
    await new FinanceReportsService(prisma as never).view(
      principal(),
      'settlements',
      {},
    );
    expect(prisma.$transaction.mock.calls[0][1]).toEqual({
      isolationLevel: 'RepeatableRead',
    });
  });
});
