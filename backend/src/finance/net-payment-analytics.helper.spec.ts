import {
  netCompletedPaymentsByMethod,
  sumNetCompletedPayments,
} from './net-payment-analytics.helper';

describe('net payment analytics', () => {
  const capture = (rows: unknown[]) => {
    const query = jest.fn().mockResolvedValue(rows);
    return {
      prisma: { $queryRaw: query } as never,
      query,
    };
  };

  it('subtracts cumulative partial refunds in the DB-side sum', async () => {
    const { prisma, query } = capture([{ amount: '400.00' }]);

    await expect(
      sumNetCompletedPayments(prisma, {
        tenantId: '00000000-0000-0000-0000-000000000001',
        studentId: '00000000-0000-0000-0000-000000000002',
      }),
    ).resolves.toBe(400);

    const sql = query.mock.calls[0][0] as { strings: string[] };
    const text = sql.strings.join('?');
    expect(text).toContain("metadata->'refunded_amount'");
    expect(text).toContain("metadata->'manual_refunded_amount'");
    expect(text).toMatch(/SUM\([\s\S]*GREATEST/);
    expect(text).toContain('p.student_id');
    expect(text).not.toContain('LIMIT');
  });

  it('returns net method totals while preserving settled-row counts', async () => {
    const { prisma, query } = capture([
      { method: 'stripe', amount: '400.00', count: 1 },
    ]);

    await expect(
      netCompletedPaymentsByMethod(prisma, {
        tenantId: '00000000-0000-0000-0000-000000000001',
      }),
    ).resolves.toEqual([{ method: 'stripe', amount: 400, count: 1 }]);
    const sql = (query.mock.calls[0][0] as { strings: string[] }).strings.join(
      '?',
    );
    expect(sql).toContain("metadata->>'refunded_amount'");
    expect(sql).toContain("metadata->>'manual_refunded_amount'");
    expect(sql).toContain('GROUP BY p.payment_method');
  });
});
