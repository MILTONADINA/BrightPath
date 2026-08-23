import {
  isMoneyReceived,
  writeNonMoneyReceiptStatus,
} from './receipt-status-write';

const T = 'tenant-1';

/**
 * Direct unit coverage for writeNonMoneyReceiptStatus (R62): the verify-receipt
 * downgrade path that must REVERSE a prior credit when a money-received receipt
 * ('completed'/'paid') is flipped to a non-money status, without leaking the
 * over-credit the way the old bare `payments.update` did.
 *
 * creditInvoice derives status from the POST-(de)increment total: it runs an
 * atomic `invoices.updateMany {increment}` (a missing invoice claims 0 rows →
 * no-op), then re-reads via `invoices.findFirst` and writes the recomputed
 * status with a second `updateMany`. The mock tracks each invoice's running
 * paid total so the re-read reflects the decrement, exactly as a real row would.
 */
const makeTx = (
  invoices: Record<
    string,
    {
      amount_paid: number; // justified: mutable test-double ledger only.
      total_amount: number; // justified: mutable test-double ledger only.
    }
  > = {},
): {
  payments: {
    updateMany: jest.Mock;
    update: jest.Mock;
    findFirst: jest.Mock;
  };
  invoices: { findFirst: jest.Mock; updateMany: jest.Mock };
  // injectable claim result for the status-guarded downgrade
  _setClaimCount: (n: number) => void;
  _setCurrentStatus: (status: string | null) => void;
} => {
  const paid: Record<string, number> = Object.fromEntries(
    Object.entries(invoices).map(([id, v]) => [id, v.amount_paid]),
  );
  let claimCount = 1;
  let currentStatus: string | null = 'verified';
  return {
    payments: {
      updateMany: jest.fn(() => Promise.resolve({ count: claimCount })),
      update: jest.fn().mockResolvedValue({}),
      findFirst: jest.fn(() => Promise.resolve({ status: currentStatus })),
    },
    invoices: {
      findFirst: jest.fn(({ where }: { where: { id: string } }) => {
        const id = where.id;
        if (invoices[id]) {
          return Promise.resolve({
            amount_paid: paid[id],
            total_amount: invoices[id].total_amount,
          });
        }
        return Promise.resolve(null);
      }),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: { id: string };
          data: { amount_paid?: { increment: number } };
        }) => {
          const id = where.id;
          if (!invoices[id]) return Promise.resolve({ count: 0 });
          if (data.amount_paid?.increment !== undefined) {
            paid[id] = (paid[id] ?? 0) + data.amount_paid.increment;
          }
          return Promise.resolve({ count: 1 });
        },
      ),
    },
    _setClaimCount: (n: number) => {
      claimCount = n;
    },
    _setCurrentStatus: (status: string | null) => {
      currentStatus = status;
    },
  };
};

const incrementCalls = (updateMany: jest.Mock) =>
  updateMany.mock.calls
    .map(([arg]) => arg)
    .filter((a) => a.data?.amount_paid?.increment !== undefined);

describe('isMoneyReceived', () => {
  it('treats only completed/paid as money-received', () => {
    expect(isMoneyReceived('completed')).toBe(true);
    expect(isMoneyReceived('paid')).toBe(true);
    expect(isMoneyReceived('pending')).toBe(false);
    expect(isMoneyReceived('rejected')).toBe(false);
    expect(isMoneyReceived('failed')).toBe(false);
    expect(isMoneyReceived('verified')).toBe(false);
    expect(isMoneyReceived(null)).toBe(false);
    expect(isMoneyReceived(undefined)).toBe(false);
  });
});

describe('writeNonMoneyReceiptStatus (R62)', () => {
  afterEach(() => jest.clearAllMocks());

  it('reverses the prior credit when a completed receipt is downgraded', async () => {
    const tx = makeTx({ 'inv-1': { amount_paid: 250, total_amount: 250 } });
    const status = await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'rejected',
      { status: 'completed', invoice_id: 'inv-1', amount: 250 },
      { notes: 'chargeback' },
    );
    expect(status).toBe('rejected');
    // status-guarded compare-and-set claim, scoped to tenant + soft-delete +
    // the receipt id + its CURRENT money-received status.
    expect(tx.payments.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'pay-1',
        tenant_id: T,
        deleted_at: null,
        status: 'completed',
      },
      data: expect.objectContaining({
        status: 'rejected',
        notes: 'chargeback',
      }),
    });
    // the plain update path is NOT used when reversing.
    expect(tx.payments.update).not.toHaveBeenCalled();
    // negative credit applied: amount_paid decremented by 250.
    const incs = incrementCalls(tx.invoices.updateMany);
    expect(incs).toHaveLength(1);
    expect(incs[0]).toMatchObject({
      where: { id: 'inv-1', tenant_id: T },
      data: { amount_paid: { increment: -250 } },
    });
  });

  it('reverses for a paid receipt too (paid is money-received)', async () => {
    const tx = makeTx({ 'inv-1': { amount_paid: 100, total_amount: 100 } });
    await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'failed',
      { status: 'paid', invoice_id: 'inv-1', amount: 100 },
      {},
    );
    expect(tx.payments.updateMany.mock.calls[0][0].where.status).toBe('paid');
    expect(incrementCalls(tx.invoices.updateMany)[0]).toMatchObject({
      data: { amount_paid: { increment: -100 } },
    });
  });

  it('returns a conflict when a money-status downgrade loses its CAS', async () => {
    const tx = makeTx({ 'inv-1': { amount_paid: 250, total_amount: 250 } });
    tx._setClaimCount(0);
    tx._setCurrentStatus('failed');
    await expect(
      writeNonMoneyReceiptStatus(
        tx as never,
        T,
        'pay-1',
        'rejected',
        { status: 'completed', invoice_id: 'inv-1', amount: 250 },
        {},
      ),
    ).rejects.toThrow('Receipt changed to failed while updating');
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('CAS-updates a non-money prior status without touching the invoice', async () => {
    const tx = makeTx({ 'inv-1': { amount_paid: 0, total_amount: 250 } });
    const status = await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'rejected',
      { status: 'verified', invoice_id: 'inv-1', amount: 250 },
      { notes: 'n' },
    );
    expect(status).toBe('rejected');
    expect(tx.payments.updateMany).toHaveBeenCalledWith({
      where: {
        id: 'pay-1',
        tenant_id: T,
        deleted_at: null,
        status: 'verified',
      },
      data: expect.objectContaining({ status: 'rejected', notes: 'n' }),
    });
    expect(tx.payments.update).not.toHaveBeenCalled();
    expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
  });

  it('still CAS-updates a completed receipt with no linked invoice', async () => {
    const tx = makeTx();
    const status = await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'rejected',
      { status: 'completed', invoice_id: null, amount: 250 },
      {},
    );
    expect(status).toBe('rejected');
    expect(tx.payments.update).not.toHaveBeenCalled();
    expect(tx.payments.updateMany.mock.calls[0][0].where).toEqual({
      id: 'pay-1',
      tenant_id: T,
      deleted_at: null,
      status: 'completed',
    });
  });

  it.each(['rejected', 'flagged', 'pending', 'failed'])(
    'preserves invoice credit when stale verified → %s races a completion',
    async (newStatus) => {
      const tx = makeTx({ 'inv-1': { amount_paid: 250, total_amount: 250 } });
      tx._setClaimCount(0);
      tx._setCurrentStatus('completed');

      await expect(
        writeNonMoneyReceiptStatus(
          tx as never,
          T,
          'pay-race',
          newStatus,
          { status: 'verified', invoice_id: 'inv-1', amount: 250 },
          {},
        ),
      ).rejects.toThrow('Receipt changed to completed while updating');
      expect(tx.payments.update).not.toHaveBeenCalled();
      expect(incrementCalls(tx.invoices.updateMany)).toHaveLength(0);
    },
  );

  it('coerces a null/non-numeric amount to 0 when reversing', async () => {
    const tx = makeTx({ 'inv-1': { amount_paid: 0, total_amount: 100 } });
    await writeNonMoneyReceiptStatus(
      tx as never,
      T,
      'pay-1',
      'failed',
      {
        status: 'completed',
        invoice_id: 'inv-1',
        amount: null,
      },
      {},
    );
    // Number(null) || 0 === 0 → a 0-amount reversal (the sign of zero is
    // irrelevant; toBe(-0) would fail Object.is against the produced +0).
    const incs = incrementCalls(tx.invoices.updateMany);
    expect(incs).toHaveLength(1);
    expect(incs[0].data.amount_paid.increment).toBe(0);
  });
});
