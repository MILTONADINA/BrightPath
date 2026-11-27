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
    ).resolves.toBe('400.00');

    const sql = query.mock.calls.at(-1)![0] as { strings: string[] };
    const text = sql.strings.join('?');
    expect(text).toContain("metadata->'refunded_amount'");
    expect(text).toContain("metadata->'manual_refunded_amount'");
    expect(text).toContain("metadata->'stripe_disputed_amount'");
    expect(text).toContain("IN ('number', 'string')");
    expect(text).toContain('(?:\\.[0-9]*)');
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
    ).resolves.toEqual([{ method: 'stripe', amount: '400.00', count: 1 }]);
    const sql = (
      query.mock.calls.at(-1)![0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain("metadata->>'refunded_amount'");
    expect(sql).toContain("metadata->>'manual_refunded_amount'");
    expect(sql).toContain("metadata->>'stripe_disputed_amount'");
    expect(sql).toContain('GROUP BY p.payment_method');
  });

  it('uses canonical split allocations for invoice cohorts and counts each payment once', async () => {
    const { prisma, query } = capture([
      { method: 'bank', amount: '60.00', count: 1 },
    ]);
    await netCompletedPaymentsByMethod(prisma, {
      tenantId: '00000000-0000-0000-0000-000000000001',
      invoiceCohort: true,
      invoiceIssueDateGte: new Date('2026-03-01T00:00:00.000Z'),
    });
    const sql = (
      query.mock.calls.at(-1)![0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain("metadata->'invoice_allocations'");
    expect(sql).toContain("metadata->'manual_refund_allocations'");
    expect(sql).toContain('allocations.amount');
    expect(sql).toContain('payment_allocation.remaining_amount');
    expect(sql).toContain('payment_allocation.remaining_total');
    expect(sql).toContain('COUNT(DISTINCT p.id)');
    expect(sql).toContain('i.student_id = p.student_id');
    expect(sql).toContain('i.issue_date >=');
    expect(sql).not.toContain('JOIN invoices i ON i.id = p.invoice_id');
  });

  it('does not let an unrelated payment outside an invoice cohort poison that cohort', async () => {
    const { prisma, query } = capture([{ amount: '25.00' }]);
    await sumNetCompletedPayments(prisma, {
      tenantId: '00000000-0000-0000-0000-000000000001',
      invoiceCohort: true,
      invoiceIssueDateGte: new Date('2026-03-01T00:00:00.000Z'),
    });

    const preflight = (
      query.mock.calls[0][0] as { strings: string[] }
    ).strings.join('?');
    expect(preflight).toContain('poisoned_invoice_relation');
    expect(preflight).toContain('FALSE');
    expect(preflight).toContain('poisoned_payment_relation');
  });

  it('scopes split allocations by their invoice school instead of the payment primary school', async () => {
    const { prisma, query } = capture([
      { method: 'bank', amount: '25.00', count: 1 },
    ]);
    await netCompletedPaymentsByMethod(prisma, {
      tenantId: '00000000-0000-0000-0000-000000000001',
      invoiceCohort: true,
      actorScope: {
        tenantWide: false,
        organizationIds: ['00000000-0000-0000-0000-000000000002'],
      },
    });
    const sql = (
      query.mock.calls.at(-1)![0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain('scope_student.organization_id IN');
    expect(sql).not.toMatch(/AND p\.organization_id IN/);
  });

  it('keeps payment-level school scope for non-invoice cohorts', async () => {
    const { prisma, query } = capture([{ amount: '25.00' }]);
    await sumNetCompletedPayments(prisma, {
      tenantId: '00000000-0000-0000-0000-000000000001',
      actorScope: {
        tenantWide: false,
        organizationIds: ['00000000-0000-0000-0000-000000000002'],
      },
    });
    const sql = (
      query.mock.calls.at(-1)![0] as { strings: string[] }
    ).strings.join('?');
    expect(sql).toContain('scope_student.organization_id IN');
    expect(sql).toContain('i.student_id = p.student_id');
  });

  it('rejects a malformed aggregate instead of publishing fabricated zero', async () => {
    const { prisma } = capture([{ amount: { corrupted: true } }]);
    await expect(
      sumNetCompletedPayments(prisma, {
        tenantId: '00000000-0000-0000-0000-000000000001',
      }),
    ).rejects.toThrow('malformed stored money');
  });
});
