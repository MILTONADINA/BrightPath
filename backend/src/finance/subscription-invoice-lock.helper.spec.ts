import {
  applySubscriptionCoverage,
  assertSubscriptionPaymentWithinBalance,
  lockSubscriptionInvoice,
  CoverageTx,
  RawTx,
} from './subscription-invoice-lock.helper';

describe('lockSubscriptionInvoice', () => {
  const captureSql = () => {
    const calls: string[] = [];
    const tx: RawTx = {
      $queryRaw: jest.fn((q: unknown) => {
        // Prisma.sql produces a { strings, values } Sql object.
        const sql = q as { strings?: string[] };
        calls.push((sql.strings ?? []).join('?'));
        return Promise.resolve([]);
      }) as unknown as RawTx['$queryRaw'],
    };
    return { tx, calls };
  };

  it('takes a FOR UPDATE row lock on the invoice', async () => {
    const { tx, calls } = captureSql();
    await lockSubscriptionInvoice(tx, 'inv-1', 'tenant-1');
    expect(calls[0]).toMatch(/FOR UPDATE/i);
    expect(calls[0]).toMatch(/subscription_invoices/);
  });

  // Prisma connects as service_role and BYPASSES RLS, so an id-only lock would
  // reach across tenants.
  it('scopes the lock by tenant_id, not by id alone', async () => {
    const { tx, calls } = captureSql();
    await lockSubscriptionInvoice(tx, 'inv-1', 'tenant-1');
    expect(calls[0]).toMatch(/tenant_id\s*=/);
  });
});

describe('applySubscriptionCoverage', () => {
  const makeTx = (sum: unknown) => {
    const updateMany = jest.fn().mockResolvedValue({ count: 1 });
    const tx = {
      subscription_payments: {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: sum } }),
      },
      subscription_invoices: { updateMany },
    } as unknown as CoverageTx;
    return { tx, updateMany };
  };

  const now = new Date('2026-07-26T10:00:00.000Z');

  it('settles the invoice when the completed payments cover it', async () => {
    const { tx, updateMany } = makeTx(1000);
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 1000,
      currency: 'USD',
      now,
    });
    expect(updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'paid',
      paid_at: now,
    });
  });

  it('leaves it partial when the payments fall short', async () => {
    const { tx, updateMany } = makeTx(400);
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 1000,
      currency: 'USD',
      now,
    });
    expect(updateMany.mock.calls[0][0].data).toMatchObject({
      status: 'partial',
      paid_at: null,
    });
  });

  // The aggregate must cover ALL completed payments, not just the one being
  // recorded — otherwise a sequence of partials never settles the invoice.
  it('aggregates every completed payment for the invoice', async () => {
    const { tx } = makeTx(1000);
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 1000,
      currency: 'USD',
      now,
    });
    const where = (tx.subscription_payments.aggregate as unknown as jest.Mock)
      .mock.calls[0][0].where;
    expect(where).toEqual({
      tenant_id: 't1',
      invoice_id: 'inv-1',
      status: 'completed',
      OR: [{ currency: 'USD' }, { currency: null }],
    });
  });

  // A Decimal sum round-trips through Number(), so an exactly-covering payment
  // set can land a hair under the total. Without the epsilon the invoice is
  // judged a fraction of a cent short and stays 'partial' forever.
  it('settles when float error leaves the sum a hair under the total', async () => {
    const { tx, updateMany } = makeTx(0.1 + 0.2); // 0.30000000000000004
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 0.3,
      currency: 'USD',
      now,
    });
    expect(updateMany.mock.calls[0][0].data.status).toBe('paid');
  });

  it('treats a null aggregate (no payments yet) as zero paid', async () => {
    const { tx, updateMany } = makeTx(null);
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 1000,
      currency: 'USD',
      now,
    });
    expect(updateMany.mock.calls[0][0].data.status).toBe('partial');
  });

  it('scopes the settlement write by tenant_id', async () => {
    const { tx, updateMany } = makeTx(1000);
    await applySubscriptionCoverage(tx, {
      tenantId: 't1',
      invoiceId: 'inv-1',
      total: 1000,
      currency: 'USD',
      now,
    });
    expect(updateMany.mock.calls[0][0].where).toEqual({
      id: 'inv-1',
      tenant_id: 't1',
    });
  });
});

describe('assertSubscriptionPaymentWithinBalance', () => {
  const makeTx = (groups: unknown[]) =>
    ({
      subscription_payments: {
        groupBy: jest.fn().mockResolvedValue(groups),
      },
    }) as unknown as CoverageTx;

  it('uses an unbounded currency group aggregate and returns invoice currency', async () => {
    const tx = makeTx([{ currency: 'KES', _sum: { amount: 40 } }]);
    await expect(
      assertSubscriptionPaymentWithinBalance(tx, {
        tenantId: 't1',
        invoiceId: 'inv-1',
        total: 100,
        amount: 60,
        currency: 'KES',
      }),
    ).resolves.toBe('KES');
    expect(
      (tx.subscription_payments.groupBy as unknown as jest.Mock).mock
        .calls[0][0],
    ).toEqual({
      by: ['currency'],
      where: {
        tenant_id: 't1',
        invoice_id: 'inv-1',
        status: 'completed',
      },
      _sum: { amount: true },
    });
  });
});
